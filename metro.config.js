const path = require('path');
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

// Keep Metro from watching large project-level folders (avoids EMFILE errors).
// Patterns are anchored to the project root so they never match folders
// inside node_modules (e.g. react-native-screens ships its own `ios/` sources,
// and react-native nests @react-native/virtualized-lists).
const escape = (p) => p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const root = escape(__dirname + path.sep);
config.resolver.blockList = [
  new RegExp(`^${root}\\.expo[/\\\\].*`),
  new RegExp(`^${root}android[/\\\\].*`),
  new RegExp(`^${root}ios[/\\\\].*`),
  new RegExp(`^${root}\\.git[/\\\\].*`),
];

module.exports = config;
