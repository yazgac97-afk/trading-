package com.eray.shredder;

import android.content.*;
import android.database.*;
import android.net.Uri;
import android.os.ParcelFileDescriptor;
import android.provider.OpenableColumns;
import java.io.*;

/** Hands single files (a PDF of the library, a copied picture) to another app, read-only and only when the user asks. */
public class Files extends ContentProvider {
    static Uri uri(Context c, String kind, String id, String name) { return new Uri.Builder().scheme("content").authority(c.getPackageName() + ".files").appendPath(kind).appendPath(id).appendPath(name).build(); }
    private File file(Uri u) throws FileNotFoundException {
        java.util.List<String> p = u.getPathSegments(); if (p.size() != 3 || !p.get(1).matches("[\\w-]{1,64}")) throw new FileNotFoundException();
        File f = p.get(0).equals("doc") ? new File(getContext().getFilesDir(), "files/" + p.get(1) + ".pdf") : new File(getContext().getCacheDir(), "t/" + p.get(1)); if (!f.isFile()) throw new FileNotFoundException(); return f;
    }
    @Override public boolean onCreate() { return true; }
    @Override public ParcelFileDescriptor openFile(Uri u, String mode) throws FileNotFoundException { return ParcelFileDescriptor.open(file(u), ParcelFileDescriptor.MODE_READ_ONLY); }
    @Override public String getType(Uri u) { return u.getPathSegments().get(0).equals("doc") ? "application/pdf" : "image/png"; }
    @Override public Cursor query(Uri u, String[] p, String s, String[] a, String o) { MatrixCursor c = new MatrixCursor(new String[]{OpenableColumns.DISPLAY_NAME, OpenableColumns.SIZE}); try { c.addRow(new Object[]{u.getLastPathSegment(), file(u).length()}); } catch (FileNotFoundException e) { /* empty */ } return c; }
    @Override public Uri insert(Uri u, ContentValues v) { return null; }
    @Override public int delete(Uri u, String s, String[] a) { return 0; }
    @Override public int update(Uri u, ContentValues v, String s, String[] a) { return 0; }
}
