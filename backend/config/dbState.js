let connected = false;

const setDbConnected = (value) => {
  connected = Boolean(value);
};

const isDbConnected = () => connected;

module.exports = {
  setDbConnected,
  isDbConnected
};

