export type NotificationLevel = 'info' | 'warn' | 'error';

export interface NotificationOptions<Message = string> {
    message: Message;
    level?: NotificationLevel;
    id?: string;
    /** Time to display in milliseconds. Use zero for manual dismissal. */
    timeout?: number;
}

export interface NotificationItem<Message = string> extends NotificationOptions<Message> {
    id: string;
    level: NotificationLevel;
    timeout: number;
}

const durations = { info: 5000, warn: 7000, error: 10000 };

/** App-owned queue. Views render the message in the application's own design system and locale. */
export class NotificationManager<Message = string> {

    readonly notifications: NotificationItem<Message>[] = [];

    private sequence = 0;
    private timers = new Map<string, number>();

    add(options: NotificationOptions<Message>) {
        const id = options.id ?? this.nextId();
        const level = options.level ?? 'info';
        const timeout = options.timeout ?? durations[level];
        this.remove(id);
        if (timeout > 0 && typeof window !== 'undefined') {
            this.timers.set(id, window.setTimeout(() => this.remove(id), timeout));
        }
        this.notifications.push({ id, level, timeout, message: options.message });
    }

    addInfo(message: Message, timeout?: number) {
        this.add({ message, level: 'info', timeout });
    }

    addWarning(message: Message, timeout?: number) {
        this.add({ message, level: 'warn', timeout });
    }

    addError(message: Message, timeout?: number) {
        this.add({ message, level: 'error', timeout });
    }

    remove(id: string) {
        const timer = this.timers.get(id);
        if (timer !== undefined) {
            window.clearTimeout(timer);
            this.timers.delete(id);
        }
        const index = this.notifications.findIndex(item => item.id === id);
        if (index >= 0) {
            this.notifications.splice(index, 1);
        }
    }

    clear() {
        for (const timer of this.timers.values()) {
            window.clearTimeout(timer);
        }
        this.timers.clear();
        this.notifications.splice(0);
    }

    private nextId() {
        let id: string;
        do {
            id = `notification-${++this.sequence}`;
        } while (this.notifications.some(item => item.id === id));
        return id;
    }

}
