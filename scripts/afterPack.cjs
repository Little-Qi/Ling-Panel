// 一次更新 Windows 的图标和版本资源。打包产物缺少版本信息时使构建失败。
const fs = require('node:fs');
const path = require('node:path');
const { NtExecutable, NtExecutableResource, Resource, Data } = require('resedit');

exports.default = async function afterPack(context) {
  if (context.electronPlatformName !== 'win32') return;
  const { productFilename, productName, version } = context.packager.appInfo;
  const filename = productFilename + '.exe';
  const target = path.join(context.appOutDir, filename);
  const image = NtExecutable.from(fs.readFileSync(target));
  const resources = NtExecutableResource.from(image);
  const icon = Data.IconFile.from(fs.readFileSync(path.join(context.packager.projectDir, 'assets', 'app-icon.ico')));
  const group = resources.entries.find((entry) => entry.type === 14); // RT_GROUP_ICON
  const [info] = Resource.VersionInfo.fromEntries(resources.entries);
  if (!group || !info || !icon.icons.length) throw new Error('应用图标或版本资源缺失');

  Resource.IconGroupEntry.replaceIconsForResource(
    resources.entries, group.id, group.lang, icon.icons.map((item) => item.data)
  );
  for (const language of info.getAllLanguagesForStringValues()) {
    info.setFileVersion(version, language.lang);
    info.setProductVersion(version, language.lang);
    info.setStringValues(language, {
      CompanyName: productName,
      ProductName: productName,
      FileDescription: productName,
      InternalName: filename,
      OriginalFilename: filename,
      FileVersion: version,
      ProductVersion: version,
    });
  }
  info.outputToResourceEntries(resources.entries);
  resources.outputResource(image);
  fs.writeFileSync(target, Buffer.from(image.generate()));
  console.log('[afterPack]', filename, version);
};
