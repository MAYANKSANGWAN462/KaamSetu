/** Database names decide what a script may do. The address itself is never printed. */

function databaseName(address) {
  try {
    return decodeURIComponent(new URL(address).pathname.slice(1)) || '(no name)';
  } catch {
    return '(address cannot be read)';
  }
}

const isDevName = (name) => name.endsWith('_dev');

/** Stops anything that erases or fills a database, unless its name ends in _dev. */
function requireDevDatabase(name) {
  if (isDevName(name)) return;
  throw new Error(`"${name}" does not end in _dev, so this is not allowed there.`);
}

/** For changes the owner may also make on the live database, by adding --live. */
function requireDevOrLive(name, args = process.argv) {
  if (isDevName(name) || args.includes('--live')) return;
  throw new Error(
    `"${name}" does not end in _dev. If you really mean this database, add --live to the command.`
  );
}

module.exports = { databaseName, isDevName, requireDevDatabase, requireDevOrLive };
