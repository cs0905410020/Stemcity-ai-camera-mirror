# Asset specifications for later phases

No sample person image replaces the live camera. Current tracking needs only the official MediaPipe task bundles downloaded by the setup script.

For basic 2D garments use a front-facing transparent PNG/WebP, 1024 × 1024 or 1024 × 1536, sRGB, under 2 MB. Keep shoulders level with a neutral torso and record normalized left/right shoulder and hip anchor points in catalogue metadata. Store the path in `clothing_items.asset_path` and color/pattern metadata in `clothing_variants.properties`. Flat neutral fabric can be tinted; texture and realistic occlusion are later model work. Do not present 2D overlays as fit/size measurements.

For eyewear use transparent 1024 × 512 PNG/WebP with left/right lens-center and bridge anchors. For hairstyles/beards use transparent 1024 × 1024 assets with face-relative temple, forehead/chin anchors and clear layer order. Store asset dimensions, allowed tint, attribution/license, anchor coordinates and version alongside each record. Source assets with appropriate usage rights. Sanitize filenames and validate MIME, decoded dimensions and byte sizes when upload support is added. This build exposes no asset upload endpoint.
