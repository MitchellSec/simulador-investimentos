package br.com.mitchellsec.rendario;

import android.content.pm.ApplicationInfo;
import android.content.pm.PackageManager;
import com.google.androidbrowserhelper.trusted.LauncherActivity;
import com.google.androidbrowserhelper.trusted.TwaLauncher;

/**
 * Abre o site em tela cheia. Prefere o Chrome mesmo quando outro navegador é o padrão, porque
 * bloqueadores podem impedir o botão do Google. Sem Chrome, usa o navegador padrão da pessoa.
 */
public class Abertura extends LauncherActivity {

    private static final String CHROME = "com.android.chrome";
    /** Primeira versão do Chrome que abre sites em tela cheia dentro de aplicativos. */
    private static final int CHROME_MINIMO = 362600000;

    @Override
    protected TwaLauncher createTwaLauncher() {
        return temChrome() ? new TwaLauncher(this, CHROME) : super.createTwaLauncher();
    }

    @SuppressWarnings("deprecation") // versionCode em int atende do Android 8 em diante
    private boolean temChrome() {
        try {
            PackageManager pm = getPackageManager();
            ApplicationInfo app = pm.getApplicationInfo(CHROME, 0);
            return app.enabled && pm.getPackageInfo(CHROME, 0).versionCode >= CHROME_MINIMO;
        } catch (PackageManager.NameNotFoundException semChrome) {
            return false;
        }
    }
}
