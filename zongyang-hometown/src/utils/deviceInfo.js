export async function collectDeviceInfo() {
  const nav = navigator;
  const connection = nav.connection || nav.mozConnection || nav.webkitConnection;
  const baseInfo = {
    screenWidth: window.screen?.width || null,
    screenHeight: window.screen?.height || null,
    screenColorDepth: window.screen?.colorDepth || null,
    language: nav.language || null,
    platform: nav.userAgentData?.platform || nav.platform || null,
    cookieEnabled: nav.cookieEnabled ?? null,
    doNotTrack: nav.doNotTrack || null,
    connectionType: connection?.type || connection?.effectiveType || null,
    deviceMemory: nav.deviceMemory || null,
    hardwareConcurrency: nav.hardwareConcurrency || null,
    touchPoints: nav.maxTouchPoints ?? null,
  };

  if (!nav.userAgentData?.getHighEntropyValues) {
    return baseInfo;
  }

  try {
    const hints = await nav.userAgentData.getHighEntropyValues([
      'architecture',
      'bitness',
      'brands',
      'fullVersionList',
      'mobile',
      'model',
      'platform',
      'platformVersion',
      'uaFullVersion',
      'wow64',
    ]);

    return {
      ...baseInfo,
      platform: hints.platform || baseInfo.platform,
      uaArchitecture: hints.architecture || null,
      uaBitness: hints.bitness || null,
      uaBrands: hints.brands || nav.userAgentData.brands || null,
      uaFullVersion: hints.uaFullVersion || null,
      uaFullVersionList: hints.fullVersionList || null,
      uaMobile: hints.mobile ?? nav.userAgentData.mobile ?? null,
      uaModel: hints.model || null,
      uaPlatformVersion: hints.platformVersion || null,
      uaWow64: hints.wow64 ?? null,
    };
  } catch {
    return {
      ...baseInfo,
      uaBrands: nav.userAgentData.brands || null,
      uaMobile: nav.userAgentData.mobile ?? null,
    };
  }
}
