<?php

use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Schedule;
use App\Services\ScheduledPushReminderService;

Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote());
})->purpose('Display an inspiring quote');

Artisan::command('notifications:dispatch-reminders', function (ScheduledPushReminderService $reminders): void {
    $this->info('Created '.$reminders->dispatchDue().' due notification records.');
})->purpose('Dispatch due OG Landmark push notification reminders');

Schedule::call(fn () => app(ScheduledPushReminderService::class)->dispatchDue())
    ->everyMinute()
    ->name('og-landmark-notification-reminders')
    ->withoutOverlapping();
