package de.safar.app;

import android.content.ContentProvider;
import android.content.ContentValues;
import android.content.Context;
import android.database.Cursor;
import android.database.MatrixCursor;
import android.net.Uri;
import android.os.ParcelFileDescriptor;
import java.io.File;
import java.io.FileNotFoundException;

/** Reicht genau eine Datei an die Kamera-App: das gerade aufgenommene Foto. Es landet nicht in der Galerie. */
public class Photo extends ContentProvider {
    static File file(Context c) { return new File(new File(c.getCacheDir(), "foto"), "foto.jpg"); }
    static Uri uri() { return Uri.parse("content://de.safar.app.foto/foto.jpg"); }
    @Override public boolean onCreate() { return true; }
    @Override public String getType(Uri u) { return "image/jpeg"; }
    @Override public ParcelFileDescriptor openFile(Uri u, String mode) throws FileNotFoundException { if (!uri().equals(u)) throw new FileNotFoundException(); File f = file(getContext()); f.getParentFile().mkdirs(); return ParcelFileDescriptor.open(f, ParcelFileDescriptor.parseMode(mode)); }
    @Override public Cursor query(Uri u, String[] p, String s, String[] a, String o) { MatrixCursor c = new MatrixCursor(new String[]{"_display_name", "_size"}); c.addRow(new Object[]{"foto.jpg", file(getContext()).length()}); return c; }
    @Override public Uri insert(Uri u, ContentValues v) { return null; }
    @Override public int delete(Uri u, String s, String[] a) { return 0; }
    @Override public int update(Uri u, ContentValues v, String s, String[] a) { return 0; }
}
