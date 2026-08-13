"use client";

import { useState } from "react";
import { Bell, CheckCheck, Inbox, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Popover,
  PopoverTrigger,
  PopoverContent,
} from "@/components/ui/popover";

type NotificationItem = {
  id: string;
  type: string;
  title: string;
  body?: string;
  isRead: boolean;
  createdAt: string;
};

const initialNotifications: NotificationItem[] = [
  {
    id: "1",
    type: "ORDER_CREATED",
    title: "New Order #LF-000042",
    body: "Acme Corp placed an order for 5x Bento Lunch Box",
    isRead: false,
    createdAt: "2026-08-12T15:00:00.000Z",
  },
  {
    id: "2",
    type: "LOW_STOCK",
    title: "Low Stock Alert: Chicken Salad",
    body: "Remaining inventory is 3 items (below threshold 5)",
    isRead: false,
    createdAt: "2026-08-12T14:00:00.000Z",
  },
];

export function NotificationsPopover() {
  const [unreadCount, setUnreadCount] = useState(2);
  const [notifications, setNotifications] = useState<NotificationItem[]>(initialNotifications);

  function markAsRead(id: string) {
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, isRead: true } : n))
    );
    setUnreadCount((prev) => Math.max(0, prev - 1));
  }

  function markAllAsRead() {
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    setUnreadCount(0);
  }

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          className="relative text-foreground hover:bg-muted"
          aria-label="Open notifications"
        >
          <Bell className="h-4 w-4" />
          {unreadCount > 0 && (
            <span className="absolute -top-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full bg-emerald-500 font-heading text-[10px] font-bold text-white shadow-xs animate-pulse">
              {unreadCount}
            </span>
          )}
        </Button>
      </PopoverTrigger>

      <PopoverContent align="end" className="w-80 sm:w-96 p-0 overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-border bg-muted/30 px-4 py-3">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-emerald-500" />
            <h4 className="font-heading text-sm font-bold">Notifications</h4>
            {unreadCount > 0 && (
              <Badge variant="emerald" className="text-[10px] px-1.5 py-0">
                {unreadCount} new
              </Badge>
            )}
          </div>
          {unreadCount > 0 && (
            <Button
              type="button"
              variant="ghost"
              size="xs"
              onClick={markAllAsRead}
              className="text-xs text-muted-foreground hover:text-foreground gap-1"
            >
              <CheckCheck className="h-3 w-3" /> Mark read
            </Button>
          )}
        </div>

        {/* List */}
        <div className="max-h-80 overflow-y-auto divide-y divide-border/60">
          {notifications.length === 0 ? (
            <div className="flex flex-col items-center justify-center p-8 text-center text-muted-foreground">
              <Inbox className="h-8 w-8 mb-2 opacity-50" />
              <p className="text-sm font-medium">No notifications yet</p>
            </div>
          ) : (
            notifications.map((item) => (
              <div
                key={item.id}
                onClick={() => markAsRead(item.id)}
                className={`flex items-start gap-3 p-3.5 transition-colors cursor-pointer hover:bg-muted/40 ${
                  !item.isRead ? "bg-indigo-50/30 dark:bg-indigo-950/20" : ""
                }`}
              >
                <div className="mt-1">
                  {!item.isRead ? (
                    <span className="size-2 rounded-full bg-emerald-500 inline-block" />
                  ) : (
                    <span className="size-2 rounded-full bg-muted-foreground/30 inline-block" />
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <p className={`text-xs font-semibold font-heading ${!item.isRead ? "text-foreground font-bold" : "text-muted-foreground"}`}>
                    {item.title}
                  </p>
                  {item.body && (
                    <p className="text-[11px] text-muted-foreground mt-0.5 line-clamp-2">
                      {item.body}
                    </p>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}
