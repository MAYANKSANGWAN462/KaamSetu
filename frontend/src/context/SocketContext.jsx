// Purpose: One live connection for the whole website, and whether it works right now.
// The server knows the person from the login, and sends everything to all their devices.
import { createContext, useContext, useEffect, useState } from "react";
import io from "socket.io-client";
import { useAuth } from "./AuthContext";

const SocketContext = createContext(null);
const OfflineContext = createContext(false);

export const useSocket = () => useContext(SocketContext);

/** True when the phone has no internet, or nothing has come through for a few seconds. */
export const useIsOffline = () => useContext(OfflineContext);

const socketBase = () =>
  (import.meta.env.VITE_API_URL || "http://localhost:5001").replace(
    /\/?api\/?$/i,
    "",
  );

const CALM_MS = 4000; // a short break is not worth a word
const ASLEEP_MS = 30000; // after this long in the background a phone has often cut the line

export const SocketProvider = ({ children }) => {
  const { user } = useAuth();
  const userId = user?._id;
  const [socket, setSocket] = useState(null);
  const [noInternet, setNoInternet] = useState(!navigator.onLine);
  const [isCut, setIsCut] = useState(false);

  useEffect(() => {
    const update = () => setNoInternet(!navigator.onLine);
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    return () => {
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
    };
  }, []);

  useEffect(() => {
    if (!userId) return undefined;

    const s = io(socketBase(), {
      // Read again for every connection, because signing in again makes a new one
      auth: (send) => send({ token: localStorage.getItem("token") }),
      transports: ["websocket", "polling"],
      tryAllTransports: true, // some networks block the first way
      withCredentials: true,
    });
    setSocket(s);

    let cutTimer;
    let retryTimer;
    let refusals = 0;
    const cut = () => {
      cutTimer ??= setTimeout(() => setIsCut(true), CALM_MS);
    };
    const back = () => {
      clearTimeout(cutTimer);
      cutTimer = undefined;
      refusals = 0;
      setIsCut(false);
    };

    s.on("connect", back);
    s.on("disconnect", (reason) => {
      if (reason !== "io client disconnect") cut();
    });
    s.on("connect_error", () => {
      if (s.active) return cut(); // it tries again by itself
      // The server said no, for example while its database was away. Then we must try again.
      refusals += 1;
      clearTimeout(retryTimer);
      retryTimer = setTimeout(() => s.connect(), Math.min(60000, 5000 * refusals));
      return undefined;
    });

    // After a break the old connection may look alive and bring nothing for a minute
    const startAgain = () => s.disconnect().connect();
    let hiddenAt = 0;
    const onVisible = () => {
      if (document.visibilityState === "hidden") hiddenAt = Date.now();
      else if (hiddenAt && Date.now() - hiddenAt > ASLEEP_MS) startAgain();
    };
    window.addEventListener("online", startAgain);
    document.addEventListener("visibilitychange", onVisible);

    return () => {
      clearTimeout(cutTimer);
      clearTimeout(retryTimer);
      window.removeEventListener("online", startAgain);
      document.removeEventListener("visibilitychange", onVisible);
      s.disconnect();
      setSocket(null);
      setIsCut(false);
    };
  }, [userId]);

  return (
    <SocketContext.Provider value={socket}>
      <OfflineContext.Provider value={noInternet || isCut}>{children}</OfflineContext.Provider>
    </SocketContext.Provider>
  );
};
