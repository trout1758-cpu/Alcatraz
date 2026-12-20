// The Mac app isn't signed with an Apple developer certificate, but Apple
// Silicon Macs refuse to open an app with no signature at all ("damaged").
// So after packing, sign it "ad hoc" (codesign -s -): the Mac then opens it
// after one "Open Anyway" in System Settings > Privacy & Security.
'use strict';
const { execFileSync } = require('child_process');
const path = require('path');

exports.default = async function adhocSign(context) {
  if (context.electronPlatformName !== 'darwin') return;
  // a universal build packs x64 and arm64 copies first ("…-temp"), then joins
  // them: sign only the joined app, or the two copies wouldn't match
  if (/-temp$/.test(context.appOutDir)) return;
  const app = path.join(context.appOutDir, `${context.packager.appInfo.productFilename}.app`);
  execFileSync('codesign', ['--force', '--deep', '--sign', '-', app], { stdio: 'inherit' });
};
