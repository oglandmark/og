<?php

namespace App\Services;

use InvalidArgumentException;

final class OfficialPushNotificationTemplates
{
    private const TEMPLATES = [
        'PROPERTY_APPROVAL' => ['type' => 'PROPERTY_APPROVED', 'category' => 'properties', 'title' => 'Your Property Has Been Approved!', 'body' => 'Great news! Your property has successfully passed our review and is now approved by OG Landmark.'],
        'PROPERTY_LIVE' => ['type' => 'PROPERTY_LIVE', 'category' => 'properties', 'title' => 'Your Property Is Now Live!', 'body' => "Your property is officially live on OG Landmark. It's now visible to potential buyers and tenants."],
        'PROPERTY_REJECTED' => ['type' => 'PROPERTY_REJECTED', 'category' => 'properties', 'title' => 'Property Review Update', 'body' => 'Your property requires some updates before publication. Please review the feedback and resubmit for approval.'],
        'NEW_BUYER_INQUIRY' => ['type' => 'NEW_BUYER_INQUIRY', 'category' => 'messages', 'title' => 'New Buyer Interest!', 'body' => 'Someone is interested in your property! A potential buyer has contacted you through OG Landmark.'],
        'NEW_PROPERTY_INQUIRY' => ['type' => 'NEW_PROPERTY_INQUIRY', 'category' => 'messages', 'title' => "You've Received a New Inquiry", 'body' => 'A new inquiry has been received for your listed property. Connect with the interested customer to explore the opportunity.'],
        'PROPERTY_VISIT_REQUEST' => ['type' => 'VISIT_REQUESTED', 'category' => 'visits', 'title' => 'New Property Visit Request', 'body' => 'A customer has requested to visit your property. Review the proposed schedule and confirm the visit.'],
        'PROPERTY_VISIT_CONFIRMED' => ['type' => 'PROPERTY_VISIT_CONFIRMED', 'category' => 'visits', 'title' => 'Property Visit Confirmed!', 'body' => 'Your property visit has been successfully scheduled. Please be available at the confirmed date and time.'],
        'UPCOMING_PROPERTY_VISIT' => ['type' => 'UPCOMING_PROPERTY_VISIT', 'category' => 'visits', 'title' => 'Upcoming Property Visit', 'body' => 'A friendly reminder: You have a scheduled property visit coming up. Get ready to welcome your potential customer.'],
        'PROPERTY_VISIT_RESCHEDULED' => ['type' => 'PROPERTY_VISIT_RESCHEDULED', 'category' => 'visits', 'title' => 'Property Visit Rescheduled', 'body' => 'Your scheduled property visit has been updated. Please check the new date and time.'],
        'PROPERTY_VISIT_CANCELLED' => ['type' => 'PROPERTY_VISIT_CANCELLED', 'category' => 'visits', 'title' => 'Property Visit Cancelled', 'body' => 'The scheduled property visit has been cancelled. Check your visit details for more information.'],
        'PROPERTY_ADDED_TO_FAVOURITES' => ['type' => 'PROPERTY_ADDED_TO_FAVOURITES', 'category' => 'properties', 'title' => 'Saved to Your Favourites!', 'body' => "This property has been added to your favourites. You can easily revisit it whenever you're ready."],
        'SAVED_PROPERTY_REMINDER' => ['type' => 'SAVED_PROPERTY_REMINDER', 'category' => 'properties', 'title' => 'Your Saved Property Awaits!', 'body' => 'Still interested? Revisit your saved property on OG Landmark and take the next step towards your dream property.'],
        'FAVOURITE_PROPERTY_UPDATE' => ['type' => 'FAVOURITE_PROPERTY_UPDATE', 'category' => 'properties', 'title' => 'An Update on Your Favourite Property', 'body' => "There's an update on a property you've saved. Explore the latest details on OG Landmark."],
        'FAVOURITE_PROPERTY_UNDER_OFFER' => ['type' => 'FAVOURITE_PROPERTY_UNDER_OFFER', 'category' => 'properties', 'title' => 'Your Favourite Property Is Now Under Offer', 'body' => "A property on your favourites list has received an offer. Check its latest status before making your decision."],
        'FAVOURITE_PROPERTY_AVAILABLE' => ['type' => 'FAVOURITE_PROPERTY_AVAILABLE', 'category' => 'properties', 'title' => "Don't Miss Your Favourite Property!", 'body' => "The property you've saved is still available. Connect with the listing representative to learn more."],
        'PROPERTY_STATUS_UPDATED' => ['type' => 'PROPERTY_STATUS_UPDATED', 'category' => 'properties', 'title' => 'Property Status Updated', 'body' => 'The status of your listed property has been updated. Visit your dashboard to view the latest information.'],
        'PROPERTY_SOLD' => ['type' => 'PROPERTY_SOLD', 'category' => 'properties', 'title' => 'Congratulations! Property Sold', 'body' => 'Your property has been marked as sold. Thank you for choosing OG Landmark.'],
        'PROPERTY_RENTED' => ['type' => 'PROPERTY_RENTED', 'category' => 'properties', 'title' => 'Property Successfully Rented', 'body' => 'Your property has been marked as rented. Thank you for listing with OG Landmark.'],
        'NEW_PROPERTY_FAVOURITE_LOCATION' => ['type' => 'NEW_PROPERTY', 'category' => 'properties', 'title' => 'New Property Just Listed!', 'body' => 'A new property matching your interests is now available. Explore the listing on OG Landmark.'],
        'PRICE_REDUCED' => ['type' => 'PRICE_REDUCED', 'category' => 'properties', 'title' => 'Price Reduced on Your Favourite Property!', 'body' => "Great news! The price of a property you've saved has been reduced. Explore this opportunity today."],
        'ACCOUNT_VERIFIED' => ['type' => 'ACCOUNT_VERIFIED', 'category' => 'account', 'title' => 'Your Profile Is Verified!', 'body' => 'Your account verification is complete. Enjoy a more trusted experience with OG Landmark.'],
        'WELCOME' => ['type' => 'WELCOME', 'category' => 'account', 'title' => 'Welcome to OG Landmark', 'body' => 'Your property journey starts here. Explore listings, save the options that interest you, and connect with confidence—all from one place.'],
    ];

    public static function payload(string $name, array $context = []): array
    {
        $template = self::TEMPLATES[$name] ?? null;
        if ($template === null) {
            throw new InvalidArgumentException('Unknown OG Landmark push notification template.');
        }

        return array_replace($template, $context);
    }
}
