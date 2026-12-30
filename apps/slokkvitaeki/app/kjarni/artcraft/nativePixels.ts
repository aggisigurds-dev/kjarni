/** Þak svo vafri-strigi springi ekki. Undir þessu: engin niðurskölun.
 *  16384 er dæmigerð hámarkshlið Chrome/Firefox. iPhone 48 MP er ~8064 px;
 *  5 MB myndavélar-JPEG er yfirleitt 4000–6000 px. */
export const MAX_NATIVE_SIDE = 16384;

/** Hæsta JPEG sem `canvas.toBlob` tekur. 1 = minnst tap, engir færri punktar. */
export const EXPORT_JPEG_QUALITY = 1;
