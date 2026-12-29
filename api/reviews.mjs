// Live Google Reviews endpoint for Cook Smart Solutions
// Zero dependencies — runs on Vercel Node.js Functions (Fluid Compute).
// Configure GOOGLE_PLACES_API_KEY (and optional GOOGLE_PLACE_ID) in Vercel
// Environment Variables to enable automatic live syncing from Google Maps.

export async function GET() {
    const apiKey = process.env.GOOGLE_PLACES_API_KEY;
    const configuredPlaceId = process.env.GOOGLE_PLACE_ID;

    if (!apiKey) {
        return Response.json(
            { configured: false, reviews: [] },
            {
                headers: {
                    'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=600'
                }
            }
        );
    }

    try {
        let place = null;

        if (configuredPlaceId) {
            const url = `https://places.googleapis.com/v1/places/${encodeURIComponent(configuredPlaceId)}`;
            const res = await fetch(url, {
                method: 'GET',
                headers: {
                    'X-Goog-Api-Key': apiKey,
                    'X-Goog-FieldMask': 'rating,userRatingCount,reviews'
                }
            });

            if (!res.ok) {
                const body = await res.text();
                console.error('Google Places detail error:', res.status, body.slice(0, 300));
                return Response.json(
                    { configured: true, error: 'upstream_error', reviews: [] },
                    { status: 502 }
                );
            }

            place = await res.json();
        } else {
            const res = await fetch('https://places.googleapis.com/v1/places:searchText', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'X-Goog-Api-Key': apiKey,
                    'X-Goog-FieldMask': 'places.id,places.rating,places.userRatingCount,places.reviews'
                },
                body: JSON.stringify({
                    textQuery: 'Cook Smart Solutions Godley TX'
                })
            });

            if (!res.ok) {
                const body = await res.text();
                console.error('Google Places search error:', res.status, body.slice(0, 300));
                return Response.json(
                    { configured: true, error: 'upstream_error', reviews: [] },
                    { status: 502 }
                );
            }

            const payload = await res.json();
            place = payload?.places?.[0] || null;
        }

        if (!place) {
            return Response.json(
                { configured: true, rating: null, reviewCount: 0, reviews: [] },
                {
                    headers: {
                        'Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=86400'
                    }
                }
            );
        }

        const reviews = Array.isArray(place.reviews)
            ? place.reviews
                  .filter((r) => typeof r?.rating === 'number' && r.rating >= 4)
                  .map((r) => ({
                      author: r.authorAttribution?.displayName || 'Google Reviewer',
                      rating: r.rating,
                      text: r.text?.text || r.originalText?.text || '',
                      relativeTime: r.relativePublishTimeDescription || 'Google Review'
                  }))
            : [];

        return Response.json(
            {
                configured: true,
                rating: place.rating ?? null,
                reviewCount: place.userRatingCount ?? reviews.length,
                reviews
            },
            {
                headers: {
                    'Cache-Control': 'public, s-maxage=21600, stale-while-revalidate=86400'
                }
            }
        );
    } catch (error) {
        console.error('Live reviews fetch failed:', error);
        return Response.json(
            { configured: true, error: 'fetch_failed', reviews: [] },
            { status: 500 }
        );
    }
}
