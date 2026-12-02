
export default class EventBus {
  constructor() {
    this.listeners = new Map();
  }

  on(eventName, callback) {
    if (!this.listeners.has(eventName)) {
      this.listeners.set(eventName, new Set());
    }

    this.listeners.get(eventName).add(callback);

    return () => {
      this.off(eventName, callback);
    };
  }

  once(eventName, callback) {
    const unsubscribe = this.on(eventName, (...args) => {
      unsubscribe();
      callback(...args);
    });

    return unsubscribe;
  }

  off(eventName, callback) {
    const eventListeners = this.listeners.get(eventName);

    if (!eventListeners) return;

    eventListeners.delete(callback);

    if (eventListeners.size === 0) {
      this.listeners.delete(eventName);
    }
  }

  emit(eventName, payload = null) {
    const eventListeners = this.listeners.get(eventName);

    if (!eventListeners) return;

    for (const callback of [...eventListeners]) {
      callback(payload);
    }
  }

  clear(eventName = null) {
    if (eventName) {
      this.listeners.delete(eventName);
      return;
    }

    this.listeners.clear();
  }

  listenerCount(eventName) {
    return this.listeners.get(eventName)?.size ?? 0;
  }
}
