// Shares pure logic (../src/lib: loyalty rules, types) and translations (../messages) with the website.
const path = require("path");
const { getDefaultConfig } = require("expo/metro-config");

const config = getDefaultConfig(__dirname);
const shared = path.resolve(__dirname, "../src/lib");
const messages = path.resolve(__dirname, "../messages");
config.watchFolders = [...(config.watchFolders ?? []), shared, messages];
config.resolver.nodeModulesPaths = [path.resolve(__dirname, "node_modules")];
module.exports = config;
