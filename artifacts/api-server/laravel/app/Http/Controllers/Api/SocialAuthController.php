<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Services\AppleOAuthService;
use App\Services\GoogleOAuthService;
use App\Services\LegacyDataStore;
use App\Services\NotificationDeliveryService;
use App\Services\SocialAccountService;
use App\Services\SocialIdentityVerifier;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use InvalidArgumentException;
use RuntimeException;
use Throwable;

final class SocialAuthController extends Controller
{
    public function login(
        Request $request,
        LegacyDataStore $store,
        NotificationDeliveryService $notifications,
        SocialIdentityVerifier $identities,
        SocialAccountService $accounts,
        AppleOAuthService $appleOAuth,
        GoogleOAuthService $googleOAuth,
    ): JsonResponse {
        $validated = $request->validate([
            'provider' => ['required', 'in:google,apple'],
            'idToken' => ['nullable', 'string', 'max:20000'],
            'ticket' => ['nullable', 'string', 'max:128'],
            'nonce' => ['nullable', 'string', 'max:200'],
            'displayName' => ['nullable', 'string', 'max:120'],
            'phone' => ['nullable', 'string', 'max:40', 'regex:/^[+0-9().\s-]+$/'],
            'termsAccepted' => ['sometimes', 'boolean'],
            'intent' => ['sometimes', 'in:login,signup'],
        ]);

        $provider = $validated['provider'];
        $idToken = trim((string) ($validated['idToken'] ?? ''));
        $ticket = trim((string) ($validated['ticket'] ?? ''));
        if (($idToken === '') === ($ticket === '')) {
            return response()->json(['error' => 'A valid provider identity token is required.'], 422);
        }
        if (! $identities->isConfigured($provider)) {
            return response()->json(['error' => ucfirst($provider).' sign-in is not configured yet.'], 503);
        }
        if ($provider === 'apple' && $idToken !== '' && empty($validated['nonce'])) {
            return response()->json(['error' => 'Apple sign-in could not be verified. Please try again.'], 422);
        }

        try {
            $identity = match (true) {
                $ticket === '' => $identities->verify(
                    $provider,
                    $idToken,
                    $provider === 'apple' ? $validated['nonce'] : null,
                ),
                $provider === 'apple' => $appleOAuth->identityForTicket($ticket),
                default => $googleOAuth->identityForTicket($ticket),
            };
        } catch (Throwable $error) {
            report($error);

            return response()->json(['error' => ucfirst($provider).' sign-in could not be verified. Please try again.'], 401);
        }
        if (! is_array($identity)) {
            return response()->json(['error' => 'The Apple sign-in session expired. Please try again.'], 401);
        }

        $result = $accounts->authenticate(
            $provider,
            $identity,
            $store,
            $notifications,
            isset($validated['phone']) ? trim($validated['phone']) : null,
            ($validated['termsAccepted'] ?? false) === true,
            isset($validated['displayName']) ? trim($validated['displayName']) : null,
            $validated['intent'] ?? 'login',
        );
        if (isset($result['error'])) {
            return response()->json([
                'error' => $result['error'],
                ...(! empty($result['code']) ? ['code' => $result['code']] : []),
            ], $result['status'] ?? 422);
        }
        if (($result['profileCompletionRequired'] ?? false) === true) {
            return response()->json([
                'profileCompletionRequired' => true,
                'identity' => $result['identity'],
            ]);
        }

        if ($ticket !== '') {
            if ($provider === 'apple') {
                $appleOAuth->forgetTicket($ticket);
            } else {
                $googleOAuth->forgetTicket($ticket);
            }
        }

        return response()->json([
            'user' => $this->publicUser($result['user']),
            'token' => $result['token'],
            'isNewUser' => ($result['isNewUser'] ?? false) === true,
        ]);
    }

    public function startGoogle(Request $request, GoogleOAuthService $googleOAuth): JsonResponse
    {
        $validated = $request->validate([
            'clientId' => ['required', 'string', 'max:255'],
            'returnUri' => ['required', 'string', 'max:2048'],
        ]);

        try {
            return response()->json($googleOAuth->start(
                $validated['clientId'],
                $validated['returnUri'],
            ));
        } catch (InvalidArgumentException $error) {
            return response()->json(['error' => $error->getMessage()], 422);
        } catch (RuntimeException $error) {
            return response()->json(['error' => 'Google server sign-in is not configured yet.'], 503);
        }
    }

    public function googleCallback(Request $request, GoogleOAuthService $googleOAuth): RedirectResponse|JsonResponse
    {
        $validated = $request->validate([
            'code' => ['required_without:error', 'nullable', 'string', 'max:4096'],
            'error' => ['nullable', 'string', 'max:100'],
            'state' => ['required', 'string', 'max:200'],
        ]);

        if (! empty($validated['error'])) {
            try {
                return redirect()->away($googleOAuth->cancelCallback($validated['state']));
            } catch (Throwable $error) {
                report($error);

                return response()->json(['error' => 'The Google sign-in session expired. Return to the app and try again.'], 400);
            }
        }

        $returnUri = $googleOAuth->returnUriForState($validated['state']);
        try {
            return redirect()->away($googleOAuth->completeCallback(
                (string) $validated['code'],
                $validated['state'],
            ));
        } catch (Throwable $error) {
            report($error);

            return $returnUri !== null
                ? redirect()->away($googleOAuth->failureRedirect($returnUri))
                : response()->json(['error' => 'Google sign-in could not be completed. Return to the app and try again.'], 400);
        }
    }

    public function startApple(Request $request, AppleOAuthService $appleOAuth): JsonResponse
    {
        $validated = $request->validate([
            'returnUri' => ['nullable', 'string', 'max:2048'],
        ]);

        try {
            return response()->json($appleOAuth->start($validated['returnUri'] ?? null));
        } catch (InvalidArgumentException $error) {
            return response()->json(['error' => $error->getMessage()], 422);
        } catch (RuntimeException $error) {
            return response()->json(['error' => 'Apple sign-in is not configured yet.'], 503);
        }
    }

    public function appleCallback(Request $request, AppleOAuthService $appleOAuth): RedirectResponse|JsonResponse
    {
        $validated = $request->validate([
            'code' => ['required_without:error', 'nullable', 'string', 'max:4096'],
            'error' => ['nullable', 'string', 'max:100'],
            'state' => ['required', 'string', 'max:200'],
        ]);

        if (! empty($validated['error'])) {
            try {
                return redirect()->away($appleOAuth->cancelCallback($validated['state']));
            } catch (Throwable $error) {
                report($error);

                return response()->json(['error' => 'The Apple sign-in session expired. Return to the app and try again.'], 400);
            }
        }

        $returnUri = $appleOAuth->returnUriForState($validated['state']);
        try {
            return redirect()->away($appleOAuth->completeCallback((string) $validated['code'], $validated['state']));
        } catch (Throwable $error) {
            report($error);

            return $appleOAuth->isConfigured()
                ? redirect()->away($appleOAuth->failureRedirect($returnUri))
                : response()->json(['error' => 'Apple sign-in could not be completed. Return to the app and try again.'], 400);
        }
    }

    private function publicUser(array $user): array
    {
        unset($user['password'], $user['resetToken'], $user['resetTokenHash'], $user['otp'], $user['secret']);

        return $user;
    }
}
