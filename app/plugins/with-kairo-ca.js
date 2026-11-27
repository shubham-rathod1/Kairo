// Trust Kairo's own CA (assets/certs/kairo_ca.crt; a public certificate) on Android, so the app can talk HTTPS to the
// API at https://<vps-ip>:8443 without a domain. System CAs stay trusted; cleartext stays off.
const fs = require('fs');
const path = require('path');
const { withAndroidManifest, withDangerousMod } = require('expo/config-plugins');

const XML = `<?xml version="1.0" encoding="utf-8"?>
<network-security-config>
  <base-config cleartextTrafficPermitted="false">
    <trust-anchors>
      <certificates src="system" />
      <certificates src="@raw/kairo_ca" />
    </trust-anchors>
  </base-config>
</network-security-config>
`;

module.exports = function withKairoCa(config) {
  config = withDangerousMod(config, [
    'android',
    async (cfg) => {
      const res = path.join(cfg.modRequest.platformProjectRoot, 'app/src/main/res');
      fs.mkdirSync(path.join(res, 'xml'), { recursive: true });
      fs.mkdirSync(path.join(res, 'raw'), { recursive: true });
      fs.writeFileSync(path.join(res, 'xml/network_security_config.xml'), XML);
      fs.copyFileSync(path.join(cfg.modRequest.projectRoot, 'assets/certs/kairo_ca.crt'), path.join(res, 'raw/kairo_ca.crt'));
      return cfg;
    },
  ]);
  return withAndroidManifest(config, (cfg) => {
    cfg.modResults.manifest.application[0].$['android:networkSecurityConfig'] = '@xml/network_security_config';
    return cfg;
  });
};
