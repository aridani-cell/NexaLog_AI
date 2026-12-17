const path = require('node:path');
const root = path.resolve(__dirname, '..');
for (const name of ['generator','operations','intelligence','data','project','views','dossier']) {
  require(path.join(root, 'assets', 'js', `${name}.js`));
}
globalThis.XLSX = require(path.join(root,'assets','vendor','xlsx.full.min.js'));
module.exports = { N: globalThis.Nexa, root };
