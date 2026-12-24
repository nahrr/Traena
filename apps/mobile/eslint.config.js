const { defineConfig, globalIgnores } = require('eslint/config');
const expo = require('eslint-config-expo/flat');

module.exports = defineConfig([globalIgnores(['dist/*', '.expo/*', 'playwright-report/*', 'src/api/schema.d.ts']), expo]);
