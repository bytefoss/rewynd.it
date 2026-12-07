export interface ParsedUA {
  device: string;
  os: string;
  browser: string;
  app?: string;
  appVersion?: string;
}

/** Small, dependency-free user-agent parser good enough for Instagram login history. */
export function parseUserAgent(ua: string | undefined): ParsedUA {
  if (!ua) return { device: 'Unknown', os: 'Unknown', browser: 'Unknown' };
  let os = 'Unknown';
  let device = 'Unknown';
  let m: RegExpExecArray | null;
  if ((m = /iPhone OS (\d+[_.]\d+)/.exec(ua)) || /iPhone/.test(ua)) {
    os = m ? `iOS ${m[1].replace('_', '.')}` : 'iOS';
    device = 'iPhone';
  } else if (/iPad/.test(ua)) {
    os = 'iPadOS';
    device = 'iPad';
  } else if ((m = /Android (\d+(?:\.\d+)?)/.exec(ua))) {
    os = `Android ${m[1]}`;
    const model = /Android [^;]+; ([^;)]+?)(?: Build|\))/.exec(ua) ?? /\(([^;]+); [^;]+; [^;]+; ([^;]+);/.exec(ua);
    device = model ? (model[2] ?? model[1]).trim() : 'Android device';
    const ig = /Instagram [\d.]+ Android \(\d+\/[\d.]+; \d+dpi; \d+x\d+; ([^;]+); ([^;]+);/.exec(ua);
    if (ig) device = `${ig[1]} ${ig[2]}`.trim();
  } else if (/Windows NT/.test(ua)) {
    os = 'Windows';
    device = 'PC';
  } else if ((m = /Mac OS X (\d+[_.]\d+)/.exec(ua))) {
    os = `macOS ${m[1].replace('_', '.')}`;
    device = 'Mac';
  } else if (/Linux/.test(ua)) {
    os = 'Linux';
    device = 'PC';
  }
  let browser = 'Unknown';
  if (/Instagram/.test(ua)) browser = 'Instagram app';
  else if ((m = /Edg\/(\d+)/.exec(ua))) browser = `Edge ${m[1]}`;
  else if ((m = /Firefox\/(\d+)/.exec(ua))) browser = `Firefox ${m[1]}`;
  else if ((m = /Chrome\/(\d+)/.exec(ua))) browser = `Chrome ${m[1]}`;
  else if ((m = /Version\/(\d+).*Safari/.exec(ua))) browser = `Safari ${m[1]}`;
  const app = /Instagram ([\d.]+)/.exec(ua);
  return { device, os, browser, ...(app ? { app: 'Instagram', appVersion: app[1] } : {}) };
}
