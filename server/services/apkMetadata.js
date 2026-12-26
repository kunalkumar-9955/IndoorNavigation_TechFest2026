import { execFileSync } from 'child_process';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { randomUUID } from 'crypto';

export function parseApkBadging(output) {
  const match = output.match(/^package: name='([^']+)' versionCode='(\d+)' versionName='([^']+)'/m);
  if (!match) {
    throw new Error('The uploaded file does not contain readable Android package metadata.');
  }
  return {
    applicationId: match[1],
    versionCode: Number(match[2]),
    versionName: match[3],
  };
}

function findAapt() {
  if (process.env.ANDROID_AAPT_PATH && fs.existsSync(process.env.ANDROID_AAPT_PATH)) {
    return process.env.ANDROID_AAPT_PATH;
  }
  const sdkRoot = process.env.ANDROID_SDK_ROOT || process.env.ANDROID_HOME;
  if (!sdkRoot) {
    throw new Error('APK inspection requires ANDROID_SDK_ROOT or ANDROID_AAPT_PATH.');
  }
  const buildTools = path.join(sdkRoot, 'build-tools');
  const versions = fs.readdirSync(buildTools)
    .filter((name) => fs.existsSync(path.join(buildTools, name, process.platform === 'win32' ? 'aapt.exe' : 'aapt')))
    .sort((a, b) => b.localeCompare(a, undefined, { numeric: true }));
  if (!versions.length) {
    throw new Error(`No Android aapt executable was found under ${buildTools}.`);
  }
  return path.join(buildTools, versions[0], process.platform === 'win32' ? 'aapt.exe' : 'aapt');
}

export function inspectApk(fileBuffer) {
  const aapt = findAapt();
  const apkPath = path.join(os.tmpdir(), `indoor-navigation-${randomUUID()}.apk`);
  try {
    fs.writeFileSync(apkPath, fileBuffer, { flag: 'wx' });
    const output = execFileSync(aapt, ['dump', 'badging', apkPath], {
      encoding: 'utf8',
      timeout: 30000,
      windowsHide: true,
    });
    return parseApkBadging(output);
  } finally {
    fs.rmSync(apkPath, { force: true });
  }
}
