/* Custom service worker extension for Web Share Target (/share-target) intake */
const SHARE_CACHE_NAME = 'docuscan-shared-intake';
const SHARE_META_KEY = '/__docuscan_shared_meta__';

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);

  if (url.pathname === '/share-target' && event.request.method === 'POST') {
    event.respondWith(
      (async () => {
        try {
          const formData = await event.request.formData();
          const title = String(formData.get('title') || '');
          const text = String(formData.get('text') || '');
          const sharedUrl = String(formData.get('url') || '');
          const rawFiles = formData.getAll('files');

          const cache = await caches.open(SHARE_CACHE_NAME);

          // Clear previous handoff entries
          const existingKeys = await cache.keys();
          await Promise.all(existingKeys.map((k) => cache.delete(k)));

          const fileDescriptors = [];
          let fileIdx = 0;

          for (const entry of rawFiles) {
            if (entry && typeof entry !== 'string' && typeof entry.arrayBuffer === 'function') {
              const key = `/__docuscan_shared_file_${fileIdx++}`;
              const headers = new Headers({
                'Content-Type': entry.type || 'application/octet-stream',
                'X-DocuScan-Filename': encodeURIComponent(entry.name || `shared_file_${fileIdx}`),
                'X-DocuScan-Size': String(entry.size || 0),
              });
              const body = await entry.arrayBuffer();
              await cache.put(key, new Response(body, { headers }));
              fileDescriptors.push({
                key,
                name: entry.name || `shared_file_${fileIdx}`,
                type: entry.type || 'application/octet-stream',
                size: entry.size || 0,
              });
            }
          }

          const meta = {
            title,
            text,
            url: sharedUrl,
            files: fileDescriptors,
            timestamp: Date.now(),
          };

          await cache.put(
            SHARE_META_KEY,
            new Response(JSON.stringify(meta), {
              headers: { 'Content-Type': 'application/json' },
            })
          );

          return Response.redirect('/?external=share', 303);
        } catch (err) {
          console.error('Share target handling failed:', err);
          return Response.redirect('/?external=share_error', 303);
        }
      })()
    );
  }
});
