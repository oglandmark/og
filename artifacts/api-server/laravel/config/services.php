<?php

return [

    'og_landmark' => [
        'website_auth_url' => env('OG_WEBSITE_AUTH_URL', 'http://127.0.0.1:25189/api/auth/me'),
    ],

    'google' => [
        'jwks_url' => 'https://www.googleapis.com/oauth2/v3/certs',
        'issuers' => ['https://accounts.google.com', 'accounts.google.com'],
        'client_ids' => array_values(array_unique(array_filter(array_map(
            'trim',
            array_merge(
                explode(',', (string) env('GOOGLE_OAUTH_CLIENT_IDS', '')),
                [(string) env('EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID', '')],
            ),
        )))),
        'client_secret' => env('GOOGLE_OAUTH_CLIENT_SECRET', ''),
        'redirect_uri' => env('GOOGLE_OAUTH_REDIRECT_URI', ''),
    ],

    'apple' => [
        'jwks_url' => 'https://appleid.apple.com/auth/keys',
        'issuers' => ['https://appleid.apple.com'],
        'client_ids' => array_values(array_filter(array_map(
            'trim',
            explode(',', (string) env('APPLE_OAUTH_CLIENT_IDS', 'com.oglandmark.app')),
        ))),
        'team_id' => env('APPLE_TEAM_ID', ''),
        'key_id' => env('APPLE_KEY_ID', ''),
        'service_id' => env('APPLE_SERVICE_ID', ''),
        'private_key' => env('APPLE_PRIVATE_KEY_P8', ''),
        'redirect_uri' => env('APPLE_OAUTH_REDIRECT_URI', env('APPLE_PREVIEW_REDIRECT_URI', env('APPLE_REDIRECT_URI', ''))),
        'mobile_redirect_uri' => env('APPLE_MOBILE_REDIRECT_URI', 'og-land-mobile://auth/apple'),
    ],

    'expo' => [
        'preview_host' => env('EXPO_GO_PREVIEW_HOST', env('REPLIT_EXPO_DEV_DOMAIN', '')),
    ],

    /*
    |--------------------------------------------------------------------------
    | Third Party Services
    |--------------------------------------------------------------------------
    |
    | This file is for storing the credentials for third party services such
    | as Mailgun, Postmark, AWS and more. This file provides the de facto
    | location for this type of information, allowing packages to have
    | a conventional file to locate the various service credentials.
    |
    */

    'postmark' => [
        'key' => env('POSTMARK_API_KEY'),
    ],

    'resend' => [
        'key' => env('RESEND_API_KEY'),
    ],

    'ses' => [
        'key' => env('AWS_ACCESS_KEY_ID'),
        'secret' => env('AWS_SECRET_ACCESS_KEY'),
        'region' => env('AWS_DEFAULT_REGION', 'us-east-1'),
    ],

    'slack' => [
        'notifications' => [
            'bot_user_oauth_token' => env('SLACK_BOT_USER_OAUTH_TOKEN'),
            'channel' => env('SLACK_BOT_USER_DEFAULT_CHANNEL'),
        ],
    ],

];
