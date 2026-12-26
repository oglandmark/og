<?php

namespace App\Services;

use InvalidArgumentException;
use RuntimeException;

final class ExpoGoOAuthReturnUri
{
    public function validate(string $returnUri): string
    {
        $expectedHost = strtolower(trim((string) config('services.expo.preview_host')));
        if ($expectedHost === '') {
            throw new RuntimeException('The Expo preview return host is not configured.');
        }

        $parts = parse_url($returnUri);
        if (! is_array($parts)) {
            throw new InvalidArgumentException('The Expo Go return link is not allowed.');
        }

        $scheme = strtolower((string) ($parts['scheme'] ?? ''));
        $host = strtolower((string) ($parts['host'] ?? ''));
        if (
            ! in_array($scheme, ['exp', 'exps'], true)
            || $host !== $expectedHost
            || ($parts['path'] ?? '') !== '/--/oauthredirect'
            || isset($parts['user'])
            || isset($parts['pass'])
            || isset($parts['port'])
            || isset($parts['query'])
            || isset($parts['fragment'])
        ) {
            throw new InvalidArgumentException('The Expo Go return link is not allowed.');
        }

        return $returnUri;
    }
}
