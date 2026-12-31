/**
 * Loaded into the test server before server.js (node --require).
 * Swaps the outside services for fakes, so a test never sends an email, calls
 * Google, uploads a picture or creates a real payment order.
 *
 * What the server tried to send is reported to the test through process.send.
 */
const Module = require('module');

const report = (type, data) => {
  if (process.send) process.send({ type, data });
};

const nodemailer = {
  createTransport: () => ({
    sendMail: async (mail) => {
      report('mail', { to: mail.to, subject: mail.subject, text: mail.text });
      return { messageId: 'fake' };
    }
  })
};

// A good Google token or code in a test is "good." followed by the person, as base64 JSON.
function readGoogle(value) {
  if (!String(value).startsWith('good.')) throw new Error('fake Google: not valid');
  return JSON.parse(Buffer.from(String(value).slice(5), 'base64').toString());
}

class OAuth2Client {
  async getToken(code) {
    readGoogle(code);
    return { tokens: { id_token: code } };
  }

  async verifyIdToken({ idToken }) {
    const person = readGoogle(idToken);
    return { getPayload: () => person };
  }
}

let uploads = 0;
const cloudinary = {
  config: () => {},
  uploader: {
    upload: async (_file, { folder }) => {
      uploads += 1;
      const publicId = `${folder}/fake-${uploads}`;
      return {
        public_id: publicId,
        secure_url: `https://res.cloudinary.com/test/image/upload/v1/${publicId}.jpg`
      };
    },
    upload_stream: () => {
      throw new Error('fake Cloudinary: upload_stream is not used');
    },
    destroy: async (publicId) => {
      report('pictureDeleted', publicId);
      return { result: 'ok' };
    }
  }
};

let orders = 0;
class Razorpay {
  constructor() {
    this.orders = {
      create: async (order) => {
        orders += 1;
        const id = `order_fake_${process.pid}_${orders}`;
        report('razorpayOrder', { id, ...order });
        return { id, ...order };
      }
    };
    this.payments = { fetch: async (id) => ({ id, method: 'upi' }) };
  }
}

const fakes = {
  nodemailer,
  'google-auth-library': { OAuth2Client },
  cloudinary: { v2: cloudinary },
  razorpay: Razorpay
};

const realLoad = Module._load;
Module._load = function load(name, ...rest) {
  return Object.prototype.hasOwnProperty.call(fakes, name)
    ? fakes[name]
    : realLoad.call(this, name, ...rest);
};
