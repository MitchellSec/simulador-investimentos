package br.com.mitchellsec.rendario;

import android.accounts.Account;
import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Intent;
import android.content.IntentSender;
import android.content.pm.PackageManager;
import android.graphics.Bitmap;
import android.graphics.Color;
import android.graphics.Insets;
import android.graphics.drawable.ColorDrawable;
import android.graphics.drawable.Drawable;
import android.graphics.drawable.LayerDrawable;
import android.hardware.biometrics.BiometricManager;
import android.hardware.biometrics.BiometricPrompt;
import android.database.Cursor;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.CancellationSignal;
import android.print.PrintAttributes;
import android.print.PrintManager;
import android.provider.OpenableColumns;
import android.util.Base64;
import android.view.Gravity;
import android.view.View;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.WindowManager;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.FrameLayout;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.TextView;

import androidx.core.content.ContextCompat;
import androidx.core.content.FileProvider;
import androidx.credentials.ClearCredentialStateRequest;
import androidx.credentials.Credential;
import androidx.credentials.CredentialManager;
import androidx.credentials.CredentialManagerCallback;
import androidx.credentials.GetCredentialRequest;
import androidx.credentials.GetCredentialResponse;
import androidx.credentials.exceptions.ClearCredentialException;
import androidx.credentials.exceptions.GetCredentialCancellationException;
import androidx.credentials.exceptions.GetCredentialException;
import androidx.webkit.JavaScriptReplyProxy;
import androidx.webkit.WebViewCompat;
import androidx.webkit.WebViewFeature;

import com.google.android.gms.auth.api.identity.AuthorizationRequest;
import com.google.android.gms.auth.api.identity.AuthorizationResult;
import com.google.android.gms.auth.api.identity.Identity;
import com.google.android.gms.common.api.ApiException;
import com.google.android.gms.common.api.Scope;
import com.google.android.libraries.identity.googleid.GetSignInWithGoogleOption;
import com.google.android.libraries.identity.googleid.GoogleIdTokenCredential;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.Collections;

/**
 * Janela do Rendário. O conteúdo vem do site e se atualiza sozinho; login, agenda, arquivos, impressão e
 * compartilhamento usam as telas do próprio Android. Só o endereço do Rendário consegue falar com esta parte.
 */
public class Abertura extends Activity {

    private static final int ARQUIVO_ABRIR = 1, ARQUIVO_SALVAR = 2, AGENDA = 3;

    private String site;
    private FrameLayout raiz;
    private WebView web;
    private View capa, falha;
    /** Cor da janela, cor atrás da barra de status e altura dessa barra. */
    private int corJanela, corTopo, altoTopo;
    private CredentialManager contas;
    private ValueCallback<Uri[]> escolha;
    private byte[] conteudoSalvar;
    private Pedido salvando, agenda, avisos;
    private JSONArray avisosNovos;
    private static final int PERMISSAO_AVISOS = 4;
    /** Arquivo que chegou pelo Compartilhar ou pelo Abrir com, até a página pedir. */
    private Intent comprovante;
    private static final int MAIOR_ARQUIVO = 15 * 1024 * 1024;

    /** Um pedido da página, com o caminho para responder. */
    private static final class Pedido {
        final int id;
        final JavaScriptReplyProxy volta;

        Pedido(int id, JavaScriptReplyProxy volta) {
            this.id = id;
            this.volta = volta;
        }

        void responde(String campo, String valor) {
            responde(campo, valor, "mime", "");
        }

        void responde(String campo, String valor, String outro, String mais) {
            manda(campo, valor, outro, mais, "");
        }

        void entrega(String campo, String valor, String mime, String nome) {
            manda(campo, valor, "mime", mime, nome);
        }

        private void manda(String campo, String valor, String outro, String mais, String nome) {
            try {
                volta.postMessage(new JSONObject().put("id", id).put(campo, valor == null ? "" : valor).put(outro, mais == null ? "" : mais).put("nome", nome).toString());
            } catch (JSONException impossivel) {
                throw new IllegalStateException(impossivel);
            }
        }
    }

    @Override
    protected void onCreate(Bundle estado) {
        super.onCreate(estado);
        site = getString(R.string.site);
        protege(getPreferences(MODE_PRIVATE).getBoolean("protege", false));
        contas = CredentialManager.create(this);
        raiz = new FrameLayout(this);
        corJanela = corTopo = fundo();
        pinta();
        setContentView(raiz);
        margens();
        criaWeb();
        capa = criaCapa();
        raiz.addView(capa);
        // Ao girar a tela ou voltar pela lista de recentes, o mesmo envio não entra de novo
        if (estado == null && (getIntent().getFlags() & Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY) == 0) guarda(getIntent());
        String tela = estado == null ? getIntent().getStringExtra("tela") : null, inicio = getString(R.string.endereco);
        web.loadUrl(tela == null ? inicio : inicio.substring(0, inicio.indexOf('#') + 1) + Avisos.tela(tela));
    }

    @Override
    protected void onNewIntent(Intent i) {
        super.onNewIntent(i);
        // Toque em um aviso: abre a tela dele. O nome é conferido, então não dá para mandar código por aqui
        if (i.hasExtra("tela")) web.evaluateJavascript("location.hash='" + Avisos.tela(i.getStringExtra("tela")) + "'", null);
        if (guarda(i)) web.evaluateJavascript("window.chegouArquivo&&chegouArquivo()", null);
    }

    private boolean guarda(Intent i) {
        if (i == null || !(Intent.ACTION_SEND.equals(i.getAction()) || Intent.ACTION_VIEW.equals(i.getAction()) && i.getData() != null)) return false;
        comprovante = i;
        return true;
    }

    /** Entrega o comprovante para a página uma vez só. O arquivo é lido na memória e não fica guardado. */
    private void entrega(Pedido p) {
        Intent i = comprovante;
        comprovante = null;
        if (i == null) {
            p.responde("nada", "1");
            return;
        }
        Uri u = Intent.ACTION_VIEW.equals(i.getAction()) ? i.getData() : i.getParcelableExtra(Intent.EXTRA_STREAM);
        if (u == null) {
            String t = i.getStringExtra(Intent.EXTRA_TEXT);
            p.responde("texto", t == null ? "" : t.substring(0, Math.min(t.length(), 20000)));
            return;
        }
        // Só arquivos oferecidos por outro app: nunca um caminho direto nem algo do próprio Rendário
        if (!"content".equals(u.getScheme()) || u.getAuthority() == null || u.getAuthority().startsWith(getPackageName())) {
            p.responde("erro", "arquivo inválido");
            return;
        }
        new Thread(() -> {
            String campo = "erro", valor = "não abriu", tipo = "", nome = "";
            try (InputStream e = getContentResolver().openInputStream(u); ByteArrayOutputStream s = new ByteArrayOutputStream()) {
                byte[] b = new byte[65536];
                int n;
                while (e != null && (n = e.read(b)) > 0 && s.size() <= MAIOR_ARQUIVO) s.write(b, 0, n);
                if (s.size() > MAIOR_ARQUIVO) {
                    campo = "grande";
                    valor = "1";
                } else if (s.size() > 0) {
                    tipo = getContentResolver().getType(u);
                    nome = nomeDe(u);
                    valor = Base64.encodeToString(s.toByteArray(), Base64.NO_WRAP);
                    campo = "dados";
                }
            } catch (Exception | OutOfMemoryError falhou) {
                // segue com o erro
            }
            String c = campo, v = valor, t = tipo, n = nome;
            runOnUiThread(() -> p.entrega(c, v, t, n));
        }).start();
    }

    /** Nome do arquivo, para saber se é OFX ou CSV quando o outro app não informa o tipo. */
    private String nomeDe(Uri u) {
        try (Cursor c = getContentResolver().query(u, new String[]{OpenableColumns.DISPLAY_NAME}, null, null, null)) {
            return c != null && c.moveToFirst() && c.getString(0) != null ? c.getString(0) : "";
        } catch (RuntimeException semNome) {
            return "";
        }
    }

    /** Deixa a página entre a barra de status, a de navegação e o teclado. */
    private void margens() {
        if (Build.VERSION.SDK_INT < 30) return; // antes do Android 11 o sistema já faz isso
        getWindow().setDecorFitsSystemWindows(false);
        raiz.setOnApplyWindowInsetsListener((v, i) -> {
            Insets s = i.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
            v.setPadding(s.left, s.top, s.right, s.bottom);
            altoTopo = s.top;
            pinta();
            return WindowInsets.CONSUMED;
        });
    }

    private void criaWeb() {
        web = new WebView(this);
        web.setBackgroundColor(fundo());
        WebSettings c = web.getSettings();
        c.setJavaScriptEnabled(true);
        c.setDomStorageEnabled(true);
        c.setAllowFileAccess(false);
        c.setAllowContentAccess(false);
        c.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        c.setTextZoom(100);
        web.setWebViewClient(new Paginas());
        web.setWebChromeClient(new Janelas());
        web.setDownloadListener((url, agente, disposicao, tipo, tamanho) -> fora(Uri.parse(url)));
        if (WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER)) {
            WebViewCompat.addWebMessageListener(web, "AppRendario", Collections.singleton(site),
                    (tela, mensagem, origem, principal, volta) -> {
                        if (principal) recebe(mensagem.getData(), volta);
                    });
        }
        raiz.addView(web, 0, new FrameLayout.LayoutParams(-1, -1));
    }

    private View criaCapa() {
        FrameLayout f = new FrameLayout(this);
        f.setBackgroundColor(fundo());
        ImageView marca = new ImageView(this);
        marca.setImageResource(R.drawable.abertura);
        f.addView(marca, new FrameLayout.LayoutParams(dp(96), dp(96), Gravity.CENTER));
        return f;
    }

    private int dp(int v) {
        return Math.round(v * getResources().getDisplayMetrics().density);
    }

    /* ---------- páginas ---------- */

    private final class Paginas extends WebViewClient {
        private boolean deuErro;

        @Override
        public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
            Uri u = r.getUrl();
            if (!r.isForMainFrame()) return false;
            String caminho = u.getPath() == null ? "" : u.getPath();
            if (site.equals(u.getScheme() + "://" + u.getAuthority()) && !caminho.endsWith(".apk")) return false;
            fora(u);
            return true;
        }

        @Override
        public void onPageStarted(WebView v, String url, Bitmap icone) {
            deuErro = false;
        }

        @Override
        public void onPageCommitVisible(WebView v, String url) {
            if (deuErro) return;
            if (falha != null) falha.setVisibility(View.GONE);
            tiraCapa();
        }

        @Override
        public void onReceivedError(WebView v, WebResourceRequest r, WebResourceError e) {
            if (!r.isForMainFrame()) return;
            deuErro = true;
            semInternet();
        }

        @Override
        public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) {
            raiz.removeView(web);
            web.destroy();
            criaWeb();
            web.loadUrl(getString(R.string.endereco));
            return true;
        }
    }

    private void tiraCapa() {
        if (capa.getVisibility() != View.VISIBLE) return;
        capa.animate().alpha(0f).setDuration(200).withEndAction(() -> capa.setVisibility(View.GONE));
    }

    private void semInternet() {
        if (falha == null) {
            LinearLayout l = new LinearLayout(this);
            l.setOrientation(LinearLayout.VERTICAL);
            l.setGravity(Gravity.CENTER);
            l.setBackgroundColor(Color.BLACK);
            l.setPadding(dp(32), 0, dp(32), 0);
            TextView t = new TextView(this);
            t.setText(R.string.sem_internet);
            t.setTextColor(Color.WHITE);
            t.setTextSize(18);
            t.setGravity(Gravity.CENTER);
            l.addView(t);
            Button b = new Button(this);
            b.setText(R.string.tentar);
            b.setAllCaps(false);
            b.setOnClickListener(x -> web.loadUrl(getString(R.string.endereco)));
            LinearLayout.LayoutParams p = new LinearLayout.LayoutParams(-2, -2);
            p.topMargin = dp(20);
            l.addView(b, p);
            l.setClickable(true);
            falha = l;
            raiz.addView(l);
        }
        falha.setVisibility(View.VISIBLE);
        capa.setVisibility(View.GONE);
    }

    /** Links de outros endereços e o APK novo abrem no navegador ou no app certo. */
    private void fora(Uri u) {
        String s = u.getScheme();
        if (!"https".equals(s) && !"mailto".equals(s)) return;
        try {
            startActivity(new Intent(Intent.ACTION_VIEW, u));
        } catch (ActivityNotFoundException semApp) {
            avisa(R.string.sem_app);
        }
    }

    private void avisa(int texto) {
        android.widget.Toast.makeText(this, texto, android.widget.Toast.LENGTH_LONG).show();
    }

    private final class Janelas extends WebChromeClient {
        @Override
        public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> volta, FileChooserParams p) {
            if (escolha != null) escolha.onReceiveValue(null);
            escolha = volta;
            try {
                startActivityForResult(new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("*/*"), ARQUIVO_ABRIR);
            } catch (ActivityNotFoundException semApp) {
                escolha = null;
                return false;
            }
            return true;
        }
    }

    @Override
    public void onBackPressed() {
        if (web.canGoBack()) web.goBack();
        else super.onBackPressed();
    }

    /* ---------- pedidos da página ---------- */

    private void recebe(String texto, JavaScriptReplyProxy volta) {
        try {
            JSONObject o = new JSONObject(texto == null ? "{}" : texto);
            Pedido p = new Pedido(o.optInt("id"), volta);
            switch (o.optString("tipo")) {
                case "login": entrar(o.getString("nonce"), p); break;
                case "agenda": pedeAgenda(o.optString("email"), p); break;
                case "sair": sair(p); break;
                case "salvar": salvar(o.getString("nome"), o.getString("mime"), conteudo(o), p); break;
                case "copiarImagem": copiarImagem(conteudo(o), p); break;
                case "biometria": biometria(o.optString("acao"), o.optString("reserva", "Cancelar"), p); break;
                case "protege":
                    getPreferences(MODE_PRIVATE).edit().putBoolean("protege", o.optBoolean("ligado")).apply();
                    protege(o.optBoolean("ligado"));
                    p.responde("ok", "1");
                    break;
                case "copiar":
                    getSystemService(ClipboardManager.class).setPrimaryClip(ClipData.newPlainText("Rendário", o.getString("texto")));
                    p.responde("ok", "1");
                    break;
                case "compartilhar":
                    startActivity(Intent.createChooser(new Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, o.getString("texto")), null));
                    p.responde("ok", "1");
                    break;
                case "imprimir":
                    getSystemService(PrintManager.class).print("Rendario", web.createPrintDocumentAdapter("Rendario"), new PrintAttributes.Builder().build());
                    p.responde("ok", "1");
                    break;
                case "recebido": entrega(p); break;
                case "avisar": avisar(o.getJSONArray("itens"), o.optBoolean("pedir"), p); break;
                case "testar":
                    Avisos.mostra(this, "Avisos ligados", "É assim que o Rendário vai avisar você.", "perfil");
                    p.responde(Avisos.permitido(this) ? "ok" : "negado", "1");
                    break;
                case "cor": cor(o.optBoolean("claro"), o.optString("topo")); p.responde("ok", "1"); break;
                default: p.responde("erro", "pedido desconhecido");
            }
        } catch (JSONException | IllegalArgumentException invalido) {
            // mensagem fora do formato: ignora
        }
    }

    /** O arquivo a guardar: texto, ou imagem em base64. */
    private static byte[] conteudo(JSONObject o) throws JSONException {
        return o.has("dados") ? Base64.decode(o.getString("dados"), Base64.DEFAULT) : o.getString("texto").getBytes(StandardCharsets.UTF_8);
    }

    /** Copia a imagem do gráfico. Ela fica na pasta temporária do app, e a próxima cópia entra no lugar. */
    private void copiarImagem(byte[] imagem, Pedido p) {
        File pasta = new File(getCacheDir(), "graficos"), f = new File(pasta, "grafico.png");
        if (!pasta.isDirectory() && !pasta.mkdirs()) {
            p.responde("erro", "sem espaço");
            return;
        }
        try (FileOutputStream s = new FileOutputStream(f)) {
            s.write(imagem);
        } catch (Exception e) {
            p.responde("erro", "não gravou");
            return;
        }
        Uri u = FileProvider.getUriForFile(this, getPackageName() + ".arquivos", f);
        getSystemService(ClipboardManager.class).setPrimaryClip(ClipData.newUri(getContentResolver(), "Gráfico do Rendário", u));
        p.responde("ok", "1");
    }

    /** Digital ou rosto. Quem confere é o Android: o app só fica sabendo se deu certo. */
    private void biometria(String acao, String reserva, Pedido p) {
        if (!temBiometria()) {
            p.responde("indisponivel", "1");
            return;
        }
        if ("pode".equals(acao)) {
            p.responde("ok", "1");
            return;
        }
        if (Build.VERSION.SDK_INT < 28) return;
        new BiometricPrompt.Builder(this)
                .setTitle("Rendário")
                .setSubtitle("Confirme que é você")
                .setNegativeButton(reserva, getMainExecutor(), (d, qual) -> p.responde("cancelado", "1"))
                .build()
                .authenticate(new CancellationSignal(), getMainExecutor(), new BiometricPrompt.AuthenticationCallback() {
                    @Override
                    public void onAuthenticationSucceeded(BiometricPrompt.AuthenticationResult r) {
                        p.responde("ok", "1");
                    }

                    @Override
                    public void onAuthenticationError(int codigo, CharSequence texto) {
                        p.responde("cancelado", "1");
                    }
                });
    }

    private boolean temBiometria() {
        if (Build.VERSION.SDK_INT < 28) return false;
        if (Build.VERSION.SDK_INT < 29) return getPackageManager().hasSystemFeature(PackageManager.FEATURE_FINGERPRINT);
        BiometricManager b = getSystemService(BiometricManager.class);
        if (b == null) return false;
        int r = Build.VERSION.SDK_INT < 30 ? b.canAuthenticate() : b.canAuthenticate(BiometricManager.Authenticators.BIOMETRIC_WEAK);
        return r == BiometricManager.BIOMETRIC_SUCCESS;
    }

    /** Sem prints e sem a imagem do app na lista de recentes, quando a pessoa pede em Segurança. */
    private void protege(boolean ligado) {
        if (ligado) getWindow().addFlags(WindowManager.LayoutParams.FLAG_SECURE);
        else getWindow().clearFlags(WindowManager.LayoutParams.FLAG_SECURE);
    }

    /** Guarda os avisos neste aparelho. A permissão só é pedida quando a pessoa acabou de ligar os avisos. */
    private void avisar(JSONArray itens, boolean pedir, Pedido p) throws JSONException {
        if (pedir && Build.VERSION.SDK_INT >= 33 && checkSelfPermission(android.Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
            if (avisos != null) avisos.responde("negado", "1");
            avisos = p;
            avisosNovos = itens;
            requestPermissions(new String[]{android.Manifest.permission.POST_NOTIFICATIONS}, PERMISSAO_AVISOS);
            return;
        }
        Avisos.troca(this, itens);
        p.responde(Avisos.permitido(this) ? "ok" : "negado", "1");
    }

    @Override
    public void onRequestPermissionsResult(int pedido, String[] quais, int[] respostas) {
        super.onRequestPermissionsResult(pedido, quais, respostas);
        if (pedido != PERMISSAO_AVISOS || avisos == null) return;
        Pedido p = avisos;
        JSONArray itens = avisosNovos;
        avisos = null;
        avisosNovos = null;
        try {
            Avisos.troca(this, itens);
            p.responde(Avisos.permitido(this) ? "ok" : "negado", "1");
        } catch (JSONException invalido) {
            p.responde("erro", "lista inválida");
        }
    }

    /** Fundo antes de a página abrir: claro ou escuro, como o aparelho. Depois, a página avisa a cor escolhida. */
    private int fundo() {
        int modo = getResources().getConfiguration().uiMode & android.content.res.Configuration.UI_MODE_NIGHT_MASK;
        return modo == android.content.res.Configuration.UI_MODE_NIGHT_YES ? Color.BLACK : Color.WHITE;
    }

    /** A faixa atrás da hora e da bateria tem a cor do topo da página; o resto da janela, a cor do tema. */
    private void pinta() {
        LayerDrawable d = new LayerDrawable(new Drawable[]{new ColorDrawable(corJanela), new ColorDrawable(corTopo)});
        d.setLayerGravity(1, Gravity.TOP | Gravity.FILL_HORIZONTAL);
        d.setLayerHeight(1, altoTopo);
        raiz.setBackground(d);
    }

    /** topo: cor em #rrggbb, sempre escura, ou vazio quando a página não tem a faixa do topo. */
    private void cor(boolean claro, String topo) {
        boolean temTopo = topo.matches("#[0-9a-fA-F]{6}"), horaEscura = claro && !temTopo;
        int fundo = claro ? Color.WHITE : Color.BLACK;
        corJanela = fundo;
        corTopo = temTopo ? Color.parseColor(topo) : fundo;
        pinta();
        web.setBackgroundColor(fundo);
        if (Build.VERSION.SDK_INT >= 30 && getWindow().getInsetsController() != null) {
            int barras = WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS | WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS;
            getWindow().getInsetsController().setSystemBarsAppearance((horaEscura ? WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS : 0)
                    | (claro ? WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS : 0), barras);
            if (Build.VERSION.SDK_INT < 35) {
                getWindow().setStatusBarColor(Color.TRANSPARENT);
                getWindow().setNavigationBarColor(Color.TRANSPARENT);
            }
        } else if (Build.VERSION.SDK_INT < 30) {
            getWindow().setStatusBarColor(corTopo);
            View v = getWindow().getDecorView();
            int antes = v.getSystemUiVisibility() & ~View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR;
            v.setSystemUiVisibility(horaEscura ? antes | View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR : antes);
        }
    }

    /** Login pela tela de contas do Android. O token vai só para a página do Rendário, que o troca pela sessão. */
    private void entrar(String nonce, Pedido p) {
        GetCredentialRequest r = new GetCredentialRequest.Builder()
                .addCredentialOption(new GetSignInWithGoogleOption.Builder(getString(R.string.cliente_web)).setNonce(nonce).build())
                .build();
        contas.getCredentialAsync(this, r, null, ContextCompat.getMainExecutor(this),
                new CredentialManagerCallback<GetCredentialResponse, GetCredentialException>() {
                    @Override
                    public void onResult(GetCredentialResponse x) {
                        Credential c = x.getCredential();
                        if (!c.getType().startsWith("com.google.android.libraries.identity.googleid.TYPE_GOOGLE_ID_TOKEN")) {
                            p.responde("erro", "tipo de conta inesperado");
                            return;
                        }
                        p.responde("token", GoogleIdTokenCredential.createFrom(c.getData()).getIdToken());
                    }

                    @Override
                    public void onError(GetCredentialException e) {
                        p.responde(e instanceof GetCredentialCancellationException ? "cancelado" : "erro", e.getClass().getSimpleName() + ": " + e.getMessage());
                    }
                });
    }

    private void sair(Pedido p) {
        contas.clearCredentialStateAsync(new ClearCredentialStateRequest(), null, ContextCompat.getMainExecutor(this),
                new CredentialManagerCallback<Void, ClearCredentialException>() {
                    @Override
                    public void onResult(Void nada) {
                        p.responde("ok", "1");
                    }

                    @Override
                    public void onError(ClearCredentialException e) {
                        p.responde("ok", "1");
                    }
                });
    }

    /** Permissão da Google Agenda, só quando a pessoa pede o lembrete automático. */
    private void pedeAgenda(String email, Pedido p) {
        AuthorizationRequest.Builder r = AuthorizationRequest.builder()
                .setRequestedScopes(Collections.singletonList(new Scope("https://www.googleapis.com/auth/calendar.app.created")));
        if (!email.isEmpty()) r.setAccount(new Account(email, "com.google"));
        Identity.getAuthorizationClient(this).authorize(r.build())
                .addOnSuccessListener(x -> {
                    if (!x.hasResolution() || x.getPendingIntent() == null) {
                        p.responde("token", x.getAccessToken());
                        return;
                    }
                    try {
                        agenda = p;
                        startIntentSenderForResult(x.getPendingIntent().getIntentSender(), AGENDA, null, 0, 0, 0);
                    } catch (IntentSender.SendIntentException e) {
                        agenda = null;
                        p.responde("erro", "não abriu a permissão");
                    }
                })
                .addOnFailureListener(e -> p.responde("erro", String.valueOf(e.getMessage())));
    }

    private void salvar(String nome, String mime, byte[] dados, Pedido p) {
        salvando = p;
        conteudoSalvar = dados;
        try {
            startActivityForResult(new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
                    .setType(mime).putExtra(Intent.EXTRA_TITLE, nome), ARQUIVO_SALVAR);
        } catch (ActivityNotFoundException semApp) {
            salvando = null;
            p.responde("erro", "sem app de arquivos");
        }
    }

    @Override
    protected void onActivityResult(int pedido, int resultado, Intent dados) {
        super.onActivityResult(pedido, resultado, dados);
        Uri u = resultado == RESULT_OK && dados != null ? dados.getData() : null;
        if (pedido == ARQUIVO_ABRIR && escolha != null) {
            escolha.onReceiveValue(u == null ? null : new Uri[]{u});
            escolha = null;
        } else if (pedido == ARQUIVO_SALVAR && salvando != null) {
            Pedido p = salvando;
            byte[] t = conteudoSalvar;
            salvando = null;
            conteudoSalvar = null;
            if (u == null) {
                p.responde("cancelado", "1");
                return;
            }
            try (OutputStream s = getContentResolver().openOutputStream(u, "wt")) {
                s.write(t);
                p.responde("ok", "1");
            } catch (Exception e) {
                p.responde("erro", "não gravou");
            }
        } else if (pedido == AGENDA && agenda != null) {
            Pedido p = agenda;
            agenda = null;
            try {
                AuthorizationResult r = Identity.getAuthorizationClient(this).getAuthorizationResultFromIntent(dados);
                p.responde("token", r.getAccessToken());
            } catch (ApiException e) {
                p.responde("cancelado", "1");
            }
        }
    }

    @Override
    protected void onDestroy() {
        raiz.removeAllViews();
        web.destroy();
        super.onDestroy();
    }
}
