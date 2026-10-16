/// <reference types="jest" />

async function loadFor(platform: string, expoGo: boolean) {
  jest.resetModules();
  jest.doMock('react-native', () => ({ Platform: { OS: platform } }));
  jest.doMock('expo', () => ({ isRunningInExpoGo: () => expoGo }));
  const imported = jest.fn();
  jest.doMock('expo-notifications', () => {
    imported();
    if (expoGo || platform === 'web') throw new Error('Unsupported notification import');
    return { setNotificationHandler: jest.fn() };
  });
  const { loadPushNotifications } = await import('../notifications');
  return { loadPushNotifications, imported };
}

describe('push notification loading', () => {
  it.each(['android', 'ios'])('never imports notifications in Expo Go on %s', async platform => {
    const { loadPushNotifications, imported } = await loadFor(platform, true);
    await expect(loadPushNotifications()).resolves.toBeNull();
    expect(imported).not.toHaveBeenCalled();
  });

  it('never imports notifications on web', async () => {
    const { loadPushNotifications, imported } = await loadFor('web', false);
    await expect(loadPushNotifications()).resolves.toBeNull();
    expect(imported).not.toHaveBeenCalled();
  });

  it.each(['android', 'ios'])('loads notifications in native builds on %s', async platform => {
    const { loadPushNotifications, imported } = await loadFor(platform, false);
    const notifications = await loadPushNotifications();
    expect(notifications?.setNotificationHandler).toBeDefined();
    expect(imported).toHaveBeenCalledTimes(1);
  });
});
