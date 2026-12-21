package com.docuscan.pdfstudio;

import android.content.ClipData;
import android.content.ContentResolver;
import android.content.Intent;
import android.database.Cursor;
import android.net.Uri;
import android.os.Bundle;
import android.provider.OpenableColumns;
import android.util.Base64;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;

import com.getcapacitor.BridgeActivity;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.util.ArrayList;
import java.util.List;

public class MainActivity extends BridgeActivity {

    private static final long MAX_EXTERNAL_FILE_BYTES = 25L * 1024L * 1024L;
    private volatile String pendingExternalPayloadJson = null;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        if (getBridge() != null && getBridge().getWebView() != null) {
            WebView webView = getBridge().getWebView();
            webView.addJavascriptInterface(new IntentBridge(), "DocuScanIntentBridge");
        }

        handleIncomingIntent(getIntent());
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        handleIncomingIntent(intent);
    }

    private void handleIncomingIntent(Intent intent) {
        if (intent == null) return;
        String action = intent.getAction();
        if (action == null) return;

        if (!Intent.ACTION_VIEW.equals(action)
                && !Intent.ACTION_SEND.equals(action)
                && !Intent.ACTION_SEND_MULTIPLE.equals(action)) {
            return;
        }

        new Thread(() -> {
            try {
                JSONObject payload = buildPayloadFromIntent(intent, action);
                if (payload != null) {
                    pendingExternalPayloadJson = payload.toString();
                    notifyWebView();
                }
            } catch (Exception ignored) {
                // Keep app launch resilient if external provider revokes permission
            }
        }).start();
    }

    private JSONObject buildPayloadFromIntent(Intent intent, String action) throws Exception {
        JSONArray filesArray = new JSONArray();
        List<Uri> uris = new ArrayList<>();

        if (Intent.ACTION_VIEW.equals(action)) {
            Uri dataUri = intent.getData();
            if (dataUri != null) {
                String scheme = dataUri.getScheme();
                if ("content".equalsIgnoreCase(scheme) || "file".equalsIgnoreCase(scheme)) {
                    uris.add(dataUri);
                } else {
                    JSONObject deepLinkPayload = new JSONObject();
                    deepLinkPayload.put("kind", "text");
                    deepLinkPayload.put("text", dataUri.toString());
                    deepLinkPayload.put("url", dataUri.toString());
                    deepLinkPayload.put("title", "رابط خارجي");
                    deepLinkPayload.put("files", filesArray);
                    return deepLinkPayload;
                }
            }
        } else if (Intent.ACTION_SEND.equals(action)) {
            Uri streamUri = getParcelableStream(intent);
            if (streamUri != null) {
                uris.add(streamUri);
            }
            if (intent.getClipData() != null) {
                ClipData clip = intent.getClipData();
                for (int i = 0; i < clip.getItemCount(); i++) {
                    Uri itemUri = clip.getItemAt(i).getUri();
                    if (itemUri != null && !uris.contains(itemUri)) {
                        uris.add(itemUri);
                    }
                }
            }
        } else if (Intent.ACTION_SEND_MULTIPLE.equals(action)) {
            ArrayList<Uri> streamUris = getParcelableStreamList(intent);
            if (streamUris != null) {
                for (Uri u : streamUris) {
                    if (u != null && !uris.contains(u)) {
                        uris.add(u);
                    }
                }
            }
        }

        ContentResolver resolver = getContentResolver();
        for (Uri uri : uris) {
            JSONObject fileObj = readUriToJson(resolver, uri, intent.getType());
            if (fileObj != null) {
                filesArray.put(fileObj);
            }
        }

        String sharedText = intent.getStringExtra(Intent.EXTRA_TEXT);
        String sharedSubject = intent.getStringExtra(Intent.EXTRA_SUBJECT);

        if (filesArray.length() == 0 && (sharedText == null || sharedText.trim().isEmpty())) {
            return null;
        }

        JSONObject payload = new JSONObject();
        payload.put("kind", filesArray.length() > 0 ? "files" : "text");
        payload.put("files", filesArray);
        if (sharedText != null) payload.put("text", sharedText);
        if (sharedSubject != null) payload.put("title", sharedSubject);
        return payload;
    }

    @SuppressWarnings("deprecation")
    private Uri getParcelableStream(Intent intent) {
        return intent.getParcelableExtra(Intent.EXTRA_STREAM);
    }

    @SuppressWarnings("deprecation")
    private ArrayList<Uri> getParcelableStreamList(Intent intent) {
        return intent.getParcelableArrayListExtra(Intent.EXTRA_STREAM);
    }

    private JSONObject readUriToJson(ContentResolver resolver, Uri uri, String fallbackMime) {
        try {
            String fileName = "external_file";
            long declaredSize = -1;

            try (Cursor cursor = resolver.query(uri, null, null, null, null)) {
                if (cursor != null && cursor.moveToFirst()) {
                    int nameIdx = cursor.getColumnIndex(OpenableColumns.DISPLAY_NAME);
                    if (nameIdx >= 0) {
                        String n = cursor.getString(nameIdx);
                        if (n != null && !n.trim().isEmpty()) fileName = n;
                    }
                    int sizeIdx = cursor.getColumnIndex(OpenableColumns.SIZE);
                    if (sizeIdx >= 0 && !cursor.isNull(sizeIdx)) {
                        declaredSize = cursor.getLong(sizeIdx);
                    }
                }
            } catch (Exception ignored) {
                String lastSeg = uri.getLastPathSegment();
                if (lastSeg != null && !lastSeg.trim().isEmpty()) fileName = lastSeg;
            }

            if (declaredSize > MAX_EXTERNAL_FILE_BYTES) {
                return null;
            }

            String mimeType = resolver.getType(uri);
            if (mimeType == null || mimeType.trim().isEmpty()) {
                mimeType = fallbackMime != null ? fallbackMime : "application/octet-stream";
            }

            ByteArrayOutputStream out = new ByteArrayOutputStream();
            long totalRead = 0;
            byte[] buffer = new byte[16384];
            try (InputStream in = resolver.openInputStream(uri)) {
                if (in == null) return null;
                int len;
                while ((len = in.read(buffer)) != -1) {
                    totalRead += len;
                    if (totalRead > MAX_EXTERNAL_FILE_BYTES) {
                        return null;
                    }
                    out.write(buffer, 0, len);
                }
            }

            JSONObject obj = new JSONObject();
            obj.put("name", fileName);
            obj.put("mimeType", mimeType);
            obj.put("size", totalRead);
            obj.put("base64", Base64.encodeToString(out.toByteArray(), Base64.NO_WRAP));
            return obj;
        } catch (Exception ignored) {
            return null;
        }
    }

    private void notifyWebView() {
        runOnUiThread(() -> {
            if (getBridge() != null && getBridge().getWebView() != null) {
                getBridge().getWebView().evaluateJavascript(
                        "window.dispatchEvent(new CustomEvent('docuscan:external-open'));",
                        null
                );
            }
        });
    }

    public class IntentBridge {
        @JavascriptInterface
        public String consumePendingIntent() {
            String value = pendingExternalPayloadJson;
            pendingExternalPayloadJson = null;
            return value;
        }
    }
}
