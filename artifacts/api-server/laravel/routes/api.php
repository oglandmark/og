<?php

use App\Http\Controllers\Api\AccountMediaController;
use App\Http\Controllers\Api\AdminController;
use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\DeveloperProjectController;
use App\Http\Controllers\Api\HealthController;
use App\Http\Controllers\Api\MobileAgentController;
use App\Http\Controllers\Api\PreviewLiveFeedController;
use App\Http\Controllers\Api\PropertyController;
use App\Http\Controllers\Api\SocialAuthController;
use App\Http\Controllers\Api\UploadController;
use App\Http\Controllers\Api\UserDashboardController;
use App\Http\Middleware\LegacyAdminAuth;
use App\Http\Middleware\LegacyBearerAuth;
use Illuminate\Support\Facades\Route;

$registerRoutes = static function (): void {
    Route::get('/health', HealthController::class);
    Route::prefix('auth')->group(function (): void {
        Route::post('/register', [AuthController::class, 'register'])->middleware('throttle:10,1');
        Route::post('/verify-email', [AuthController::class, 'verifyRegistrationEmail'])->middleware('throttle:10,1');
        Route::post('/resend-verification', [AuthController::class, 'resendRegistrationEmail'])->middleware('throttle:3,1');
        Route::post('/forgot-password', [AuthController::class, 'forgotPassword'])->middleware('throttle:5,1');
        Route::post('/verify-reset-code', [AuthController::class, 'verifyPasswordResetCode'])->middleware('throttle:10,1');
        Route::post('/reset-password', [AuthController::class, 'resetPassword'])->middleware('throttle:10,1');
        Route::post('/login', [AuthController::class, 'login'])->middleware('throttle:10,1');
        Route::post('/social', [SocialAuthController::class, 'login'])->middleware('throttle:10,1');
        Route::post('/google/start', [SocialAuthController::class, 'startGoogle'])->middleware('throttle:10,1');
        Route::get('/google/callback', [SocialAuthController::class, 'googleCallback'])->middleware('throttle:20,1');
        Route::post('/apple/start', [SocialAuthController::class, 'startApple'])->middleware('throttle:10,1');
        Route::post('/apple/callback', [SocialAuthController::class, 'appleCallback'])->middleware('throttle:20,1');
        Route::post('/admin-verify', [AuthController::class, 'adminVerify'])->middleware('throttle:10,1');
        Route::post('/logout', [AuthController::class, 'logout']);
        Route::middleware(LegacyBearerAuth::class)->get('/me', [AuthController::class, 'me']);
    });

    Route::get('/properties', [PropertyController::class, 'index']);
    Route::get('/properties/{id}', [PropertyController::class, 'show'])->whereNumber('id');
    Route::get('/projects', [DeveloperProjectController::class, 'index']);
    Route::get('/projects/{id}', [DeveloperProjectController::class, 'show']);
    Route::get('/mobile/banners', [AdminController::class, 'publicMobileBanners']);
    Route::middleware('throttle:60,1')->prefix('preview/live')->group(function (): void {
        Route::get('/properties', [PreviewLiveFeedController::class, 'properties']);
        Route::get('/properties/{id}', [PreviewLiveFeedController::class, 'property'])->whereNumber('id');
        Route::get('/mobile-agents', [PreviewLiveFeedController::class, 'mobileAgents']);
        Route::get('/mobile/settings', [PreviewLiveFeedController::class, 'mobileSettings']);
        Route::get('/mobile/banners', [PreviewLiveFeedController::class, 'mobileBanners']);
    });
    Route::get('/mobile-agents', [MobileAgentController::class, 'index']);
    Route::middleware(LegacyBearerAuth::class)->group(function (): void {
        Route::get('/account', [UserDashboardController::class, 'account']);
        Route::put('/account', [UserDashboardController::class, 'updateAccount']);
        Route::get('/saved/{userId}', [UserDashboardController::class, 'saved'])->whereNumber('userId');
        Route::post('/saved/{userId}/{propertyId}', [UserDashboardController::class, 'toggleSaved'])->whereNumber('userId')->whereNumber('propertyId');
        Route::get('/comparison', [UserDashboardController::class, 'comparison']);
        Route::put('/comparison', [UserDashboardController::class, 'saveComparison']);
        Route::delete('/comparison', [UserDashboardController::class, 'clearComparison']);
        Route::get('/appointments', [UserDashboardController::class, 'appointments']);
        Route::post('/appointments', [UserDashboardController::class, 'requestAppointment']);
        Route::patch('/appointments/{id}', [UserDashboardController::class, 'cancelAppointment'])->whereNumber('id');
        Route::patch('/appointments/{id}/status', [UserDashboardController::class, 'updateAppointmentStatus'])->whereNumber('id');
        Route::get('/offers', [UserDashboardController::class, 'offers']);
        Route::get('/inquiries', [UserDashboardController::class, 'inquiries']);
        Route::post('/inquiries', [UserDashboardController::class, 'submitInquiry']);
        Route::get('/notifications', [UserDashboardController::class, 'notifications']);
        Route::get('/notifications/unread-count', [UserDashboardController::class, 'unreadNotificationCount']);
        Route::patch('/notifications/{id}/read', [UserDashboardController::class, 'markNotificationRead'])->whereNumber('id');
        Route::patch('/notifications/mark-all-read', [UserDashboardController::class, 'markAllNotificationsRead']);
        Route::delete('/notifications/{id}', [UserDashboardController::class, 'deleteNotification'])->whereNumber('id');
        Route::get('/notification-preferences', [UserDashboardController::class, 'notificationPreferences']);
        Route::put('/notification-preferences', [UserDashboardController::class, 'updateNotificationPreferences']);
        Route::patch('/users/{userId}/push-token', [UserDashboardController::class, 'updatePushToken'])
            ->whereNumber('userId')->middleware('throttle:30,1');
        Route::get('/saved-searches', [UserDashboardController::class, 'savedSearches']);
        Route::post('/saved-searches', [UserDashboardController::class, 'createSavedSearch']);
        Route::delete('/saved-searches/{id}', [UserDashboardController::class, 'deleteSavedSearch']);
        Route::get('/visit-history', [UserDashboardController::class, 'visitHistory']);
        Route::get('/conversations', [UserDashboardController::class, 'conversations']);
        Route::get('/conversations/{id}/messages', [UserDashboardController::class, 'messages'])->whereNumber('id');
        Route::post('/conversations/{id}/messages', [UserDashboardController::class, 'sendMessage'])->whereNumber('id');
        Route::put('/account/profile-photo', [AccountMediaController::class, 'updateProfilePhoto']);
        Route::put('/account/cover-photo', [AccountMediaController::class, 'updateCoverPhoto']);
        Route::post('/upload/single', [UploadController::class, 'singleImage']);
        Route::post('/upload', [UploadController::class, 'imageCollection']);
        Route::post('/upload/video', [UploadController::class, 'video']);
        Route::get('/my-properties', [PropertyController::class, 'mine']);
        Route::post('/properties', [PropertyController::class, 'store']);
        Route::put('/properties/{id}', [PropertyController::class, 'update'])->whereNumber('id');
        Route::delete('/properties/{id}', [PropertyController::class, 'destroy'])->whereNumber('id');
        Route::patch('/properties/{id}/listing-status', [PropertyController::class, 'setListingStatus'])->whereNumber('id');
        Route::patch('/properties/{id}/resubmit', [PropertyController::class, 'resubmit'])->whereNumber('id');
        Route::middleware(LegacyAdminAuth::class)->group(function (): void {
            // The published Admin dashboard still calls the legacy /users API paths.
            // Keep these aliases admin-protected while the preview proxy maps them locally.
            Route::get('/users', [AdminController::class, 'users']);
            Route::put('/users/{id}', [AdminController::class, 'updateUser']);
            Route::delete('/users/{id}', [AdminController::class, 'deleteUser']);
            Route::get('/admin/users', [AdminController::class, 'users']);
            Route::put('/admin/users/{id}', [AdminController::class, 'updateUser']);
            Route::patch('/admin/users/{id}/role', [AdminController::class, 'updateUserRole']);
            Route::patch('/admin/users/{id}/permissions', [AdminController::class, 'updateUserPermissions']);
            Route::delete('/admin/users/{id}', [AdminController::class, 'deleteUser']);
            Route::get('/admin/users/{id}/activity', [AdminController::class, 'userActivity']);
            Route::get('/admin/reports', [AdminController::class, 'reports']);
            Route::patch('/admin/reports/{id}', [AdminController::class, 'updateReport']);
            Route::get('/admin/properties', [AdminController::class, 'properties']);
            Route::delete('/admin/properties/{id}', [AdminController::class, 'deleteProperty'])->whereNumber('id');
            Route::patch('/admin/properties/{id}', [AdminController::class, 'updateProperty'])->whereNumber('id');
            Route::patch('/admin/properties/{id}/visibility', [AdminController::class, 'setPropertyVisibility'])->whereNumber('id');
            Route::patch('/admin/properties/{id}/feature', [AdminController::class, 'setPropertyFeatured'])->whereNumber('id');
            Route::patch('/admin/properties/{id}/recommend', [AdminController::class, 'setPropertyRecommended'])->whereNumber('id');
            Route::patch('/admin/properties/{id}/agent', [AdminController::class, 'assignPropertyAgent'])->whereNumber('id');
            Route::get('/admin/properties/{id}/review', [AdminController::class, 'propertyReview'])->whereNumber('id');
            Route::patch('/admin/properties/{id}/media', [AdminController::class, 'updatePropertyMedia'])->whereNumber('id');
            Route::post('/admin/properties/bulk-review', [AdminController::class, 'bulkReviewProperties']);
            Route::patch('/properties/{id}/{action}', [AdminController::class, 'moderateProperty'])
                ->whereNumber('id')->whereIn('action', ['approve', 'reject', 'request-changes']);
            Route::get('/admin/mobile-agents', [AdminController::class, 'mobileAgents']);
            Route::post('/admin/mobile-agents', [AdminController::class, 'createMobileAgent']);
            Route::patch('/admin/mobile-agents/{id}', [AdminController::class, 'updateMobileAgent']);
            Route::delete('/admin/mobile-agents/{id}', [AdminController::class, 'deleteMobileAgent']);
            Route::get('/admin/mobile-agent-preview-hidden', [AdminController::class, 'hiddenMobileAgentPreviewIds']);
            Route::post('/admin/mobile-agent-preview-hidden', [AdminController::class, 'hideMobileAgentPreview']);
            Route::get('/admin/city-agents', [AdminController::class, 'cityAgents']);
            Route::get('/admin/developer-projects', [AdminController::class, 'developerProjects']);
            Route::post('/mobile/push', [AdminController::class, 'broadcastPush'])->middleware('throttle:10,1');
            Route::get('/admin/mobile/banners', [AdminController::class, 'mobileBanners']);
            Route::get('/mobile/banners/all', [AdminController::class, 'mobileBanners']);
            Route::post('/admin/mobile/banners', [AdminController::class, 'createMobileBanner']);
            Route::put('/admin/mobile/banners/{id}', [AdminController::class, 'updateMobileBanner'])->whereNumber('id');
            Route::delete('/admin/mobile/banners/{id}', [AdminController::class, 'deleteMobileBanner'])->whereNumber('id');
            Route::get('/admin/mobile-banner-preview-hidden', [AdminController::class, 'hiddenMobileBannerPreviewIds']);
            Route::post('/admin/mobile-banner-preview-hidden', [AdminController::class, 'hideMobileBannerPreview']);
        });
    });
    Route::get('/admin/property-media/{filename}', [AdminController::class, 'propertyMedia'])
        ->where('filename', '[A-Za-z0-9._-]+');
};

// Keep direct API paths for local service testing and add the artifact's
// path-prefixed routes for the Replit preview proxy.
Route::prefix('api')->group($registerRoutes);
Route::prefix('api-legacy/api')->group($registerRoutes);
