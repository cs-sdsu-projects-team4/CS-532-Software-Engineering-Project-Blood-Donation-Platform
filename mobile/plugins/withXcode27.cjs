// Compatibility for the Expo SDK 53 template with the iOS 27 SDK.
// The generated iOS directory is ignored; this plugin recreates the local fix.
const fs = require('fs');
const path = require('path');
const { withAppDelegate, withInfoPlist, withPodfile } = require('expo/config-plugins');

module.exports = function withXcode27(config) {
  config = withAppDelegate(config, mod => {
    if (mod.modResults.language !== 'swift' || !mod.modResults.contents.includes('ExpoReactNativeFactory')) {
      throw new Error('Unexpected AppDelegate template; review the Xcode 27 compatibility plugin.');
    }
    mod.modResults.contents = fs.readFileSync(path.join(__dirname, 'AppDelegate.xcode27.swift'), 'utf8');
    return mod;
  });
  config = withInfoPlist(config, mod => {
    mod.modResults.UIApplicationSceneManifest = {
      UIApplicationSupportsMultipleScenes: false,
      UISceneConfigurations: { UIWindowSceneSessionRoleApplication: [{
        UISceneConfigurationName: 'Default Configuration',
        UISceneDelegateClassName: '$(PRODUCT_MODULE_NAME).SceneDelegate'
      }] }
    };
    return mod;
  });
  return withPodfile(config, mod => {
    const marker = '# XCODE27_MOBILE_COMPAT';
    if (!mod.modResults.contents.includes(marker)) {
      const anchor = '  post_install do |installer|';
      if (!mod.modResults.contents.includes(anchor)) throw new Error('Unexpected Podfile template.');
      mod.modResults.contents = mod.modResults.contents.replace(anchor, `${anchor}\n    ${marker}\n    installer.pods_project.targets.each do |target|\n      target.build_configurations.each do |configuration|\n        version = configuration.build_settings['IPHONEOS_DEPLOYMENT_TARGET']\n        if version && Gem::Version.new(version) < Gem::Version.new('15.1')\n          configuration.build_settings['IPHONEOS_DEPLOYMENT_TARGET'] = '15.1'\n        end\n      end\n    end\n    fmt_header = File.join(installer.sandbox.root, 'fmt/include/fmt/base.h')\n    if File.exist?(fmt_header)\n      contents = File.read(fmt_header)\n      needle = '#if !defined(__cpp_lib_is_constant_evaluated)'\n      if contents.include?(needle)\n        File.chmod(0644, fmt_header)\n        File.write(fmt_header, contents.sub(needle, '#if 1 /* Xcode 27 fmt compatibility */'))\n      end\n    end\n`);
    }
    return mod;
  });
};
