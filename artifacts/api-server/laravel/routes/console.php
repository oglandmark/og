<?php

use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Schedule;
use App\Services\ScheduledNotificationDigestService;
use App\Services\ScheduledPushReminderService;

Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote());
})->purpose('Display an inspiring quote');

Artisan::command(
    'notifications:dispatch-reminders',
    function (ScheduledPushReminderService $reminders, ScheduledNotificationDigestService $digests): void {
        $reminderCount = $reminders->dispatchDue();
        $digestCount = $digests->dispatchDue();
        $this->info("Created {$reminderCount} due reminder records and sent {$digestCount} notification digests.");
    }
)->purpose('Dispatch due OG Landmark notification reminders and digests');

Schedule::call(function (): void {
    app(ScheduledPushReminderService::class)->dispatchDue();
    app(ScheduledNotificationDigestService::class)->dispatchDue();
})
    ->everyMinute()
    ->name('og-landmark-notification-delivery')
    ->withoutOverlapping();
