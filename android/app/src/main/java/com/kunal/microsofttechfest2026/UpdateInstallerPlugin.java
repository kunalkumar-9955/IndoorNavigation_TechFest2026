package com.kunal.microsofttechfest2026;

import android.content.Intent;
import android.content.pm.PackageManager;
import android.content.pm.PackageInfo;
import android.content.pm.Signature;
import android.content.pm.SigningInfo;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import android.util.Base64;
import androidx.core.content.FileProvider;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.io.File;
import java.io.FileOutputStream;
import java.util.Collections;
import java.util.List;

@CapacitorPlugin(name = "UpdateInstaller")
public class UpdateInstallerPlugin extends Plugin {
    @PluginMethod
    public void getAppInfo(PluginCall call) {
        try {
            PackageInfo packageInfo = getContext().getPackageManager()
                    .getPackageInfo(getContext().getPackageName(), 0);
            JSObject result = new JSObject();
            result.put("applicationId", getContext().getPackageName());
            result.put("versionName", packageInfo.versionName);
            result.put("versionCode", getVersionCode(packageInfo));
            call.resolve(result);
        } catch (Exception error) {
            call.reject("Unable to read the installed application version.", error);
        }
    }

    @PluginMethod
    public void installApk(PluginCall call) {
        String base64 = call.getString("base64");
        String fileName = call.getString("fileName", "indoor-navigation-update.apk");
        if (base64 == null || base64.isEmpty()) {
            call.reject("Verified APK data is required.");
            return;
        }

        try {
            File updateDirectory = new File(getContext().getCacheDir(), "updates");
            if (!updateDirectory.exists()) {
                updateDirectory.mkdirs();
            }
            String safeFileName = fileName.matches("[A-Za-z0-9._-]+")
                    ? fileName : "indoor-navigation-update.apk";
            File apkFile = new File(updateDirectory, safeFileName);
            try (FileOutputStream stream = new FileOutputStream(apkFile)) {
                stream.write(Base64.decode(base64, Base64.DEFAULT));
            }
            verifyUpdatePackage(apkFile);

            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O
                    && !getContext().getPackageManager().canRequestPackageInstalls()) {
                Intent settingsIntent = new Intent(
                        Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                        Uri.parse("package:" + getContext().getPackageName())
                );
                settingsIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                getActivity().startActivity(settingsIntent);
                JSObject result = new JSObject();
                result.put("action", "permission_required");
                result.put("message", "Allow installs from this app, then tap Install Update Now again.");
                call.resolve(result);
                return;
            }

            Uri apkUri = FileProvider.getUriForFile(
                    getContext(),
                    getContext().getPackageName() + ".fileprovider",
                    apkFile
            );
            Intent intent = new Intent(Intent.ACTION_VIEW);
            intent.setDataAndType(apkUri, "application/vnd.android.package-archive");
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            getActivity().startActivity(intent);

            JSObject result = new JSObject();
            result.put("action", "android_package_installer_opened");
            result.put("message", "Android Package Installer opened. Confirm or cancel the installation.");
            call.resolve(result);
        } catch (Exception error) {
            call.reject("Unable to open Android Package Installer.", error);
        }
    }

    private void verifyUpdatePackage(File apkFile) throws Exception {
        PackageManager packageManager = getContext().getPackageManager();
        int flags = Build.VERSION.SDK_INT >= Build.VERSION_CODES.P
                ? PackageManager.GET_SIGNING_CERTIFICATES
                : PackageManager.GET_SIGNATURES;
        PackageInfo candidate = packageManager.getPackageArchiveInfo(apkFile.getAbsolutePath(), flags);
        if (candidate == null || candidate.packageName == null) {
            throw new IllegalArgumentException("The downloaded file is not a readable Android APK.");
        }
        String installedPackageName = getContext().getPackageName();
        if (!installedPackageName.equals(candidate.packageName)) {
            throw new IllegalArgumentException("The APK application ID does not match the installed app.");
        }

        PackageInfo installed = packageManager.getPackageInfo(installedPackageName, flags);
        if (getVersionCode(candidate) <= getVersionCode(installed)) {
            throw new IllegalArgumentException("The APK version code must be higher than the installed version.");
        }
        if (!getSignerIds(candidate).equals(getSignerIds(installed))) {
            throw new SecurityException("The APK signing certificate does not match the installed app.");
        }
    }

    private long getVersionCode(PackageInfo packageInfo) {
        return Build.VERSION.SDK_INT >= Build.VERSION_CODES.P
                ? packageInfo.getLongVersionCode()
                : packageInfo.versionCode;
    }

    private List<String> getSignerIds(PackageInfo packageInfo) {
        Signature[] signatures;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            SigningInfo signingInfo = packageInfo.signingInfo;
            if (signingInfo == null) return Collections.emptyList();
            signatures = signingInfo.hasMultipleSigners()
                    ? signingInfo.getApkContentsSigners()
                    : signingInfo.getSigningCertificateHistory();
        } else {
            signatures = packageInfo.signatures;
        }
        if (signatures == null) return Collections.emptyList();
        List<String> signerIds = new java.util.ArrayList<>();
        for (Signature signature : signatures) {
            signerIds.add(signature.toCharsString());
        }
        Collections.sort(signerIds);
        return signerIds;
    }
}
