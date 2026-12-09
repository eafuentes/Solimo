module.exports = function (api) {
  api.cache(true);
  return {
    // babel-preset-expo auto-adds the react-native-worklets plugin (Reanimated 4)
    presets: ['babel-preset-expo'],
  };
};
