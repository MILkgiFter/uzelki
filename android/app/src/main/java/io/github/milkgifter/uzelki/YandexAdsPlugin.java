package io.github.milkgifter.uzelki;

import androidx.annotation.NonNull;
import androidx.annotation.Nullable;

import com.getcapacitor.JSObject;
import com.getcapacitor.Logger;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.yandex.mobile.ads.common.AdError;
import com.yandex.mobile.ads.common.AdRequest;
import com.yandex.mobile.ads.common.AdRequestError;
import com.yandex.mobile.ads.common.ImpressionData;
import com.yandex.mobile.ads.common.YandexAds;
import com.yandex.mobile.ads.interstitial.InterstitialAd;
import com.yandex.mobile.ads.interstitial.InterstitialAdEventListener;
import com.yandex.mobile.ads.interstitial.InterstitialAdLoadListener;
import com.yandex.mobile.ads.interstitial.InterstitialAdLoader;
import com.yandex.mobile.ads.rewarded.Reward;
import com.yandex.mobile.ads.rewarded.RewardedAd;
import com.yandex.mobile.ads.rewarded.RewardedAdEventListener;
import com.yandex.mobile.ads.rewarded.RewardedAdLoadListener;
import com.yandex.mobile.ads.rewarded.RewardedAdLoader;

// Реклама Яндекса (РСЯ) напрямую: в Play — запасной источник после AdMob, в RuStore — единственный (src/ads.js).
// Автозапуск SDK выключен в AndroidManifest: сначала setConsent, потом init.
// Нет рекламы или ошибка — не падаем, а отвечаем earned/shown = false. SDK требует вызовов из главного потока.
@CapacitorPlugin(name = "YandexAds")
public class YandexAdsPlugin extends Plugin {
    // загрузчик и ролик держим в полях, пока идёт показ, чтобы их не собрал сборщик мусора
    private RewardedAdLoader rewardedLoader;
    private InterstitialAdLoader interstitialLoader;
    private RewardedAd rewarded;
    private InterstitialAd interstitial;

    // выполнить в главном потоке; экрана уже нет (приложение закрывают) — вежливо отказать
    private void ui(PluginCall call, Runnable run) {
        android.app.Activity activity = getActivity();
        if (activity == null) {
            call.reject("no activity");
            return;
        }
        activity.runOnUiThread(run);
    }

    // согласие на обработку личных данных: { value } — решение игрока из формы UMP
    @PluginMethod
    public void setConsent(PluginCall call) {
        boolean value = Boolean.TRUE.equals(call.getBoolean("value", false));
        ui(call, () -> {
            try {
                YandexAds.setUserConsent(value);
                call.resolve();
            } catch (Exception e) {
                call.reject(e.getMessage(), e);
            }
        });
    }

    @PluginMethod
    public void init(PluginCall call) {
        ui(call, () -> {
            try {
                YandexAds.initialize(getContext().getApplicationContext(), call::resolve);
            } catch (Exception e) {
                call.reject(e.getMessage(), e);
            }
        });
    }

    @PluginMethod
    public void showRewarded(PluginCall call) {
        start(call, "earned", (unitId) -> {
            if (rewardedLoader == null) rewardedLoader = new RewardedAdLoader(getContext().getApplicationContext());
            rewardedLoader.loadAd(new AdRequest.Builder(unitId).build(), new RewardedAdLoadListener() {
                @Override
                public void onAdLoaded(@NonNull RewardedAd ad) {
                    try {
                        rewarded = ad;
                        ad.setAdEventListener(new RewardedListener(call));
                        ad.show(getActivity());
                    } catch (Exception e) {
                        closeRewarded(call, false, e.getMessage());
                    }
                }

                @Override
                public void onAdFailedToLoad(@NonNull AdRequestError error) {
                    closeRewarded(call, false, error.getDescription());
                }
            });
        });
    }

    @PluginMethod
    public void showInterstitial(PluginCall call) {
        start(call, "shown", (unitId) -> {
            if (interstitialLoader == null) interstitialLoader = new InterstitialAdLoader(getContext().getApplicationContext());
            interstitialLoader.loadAd(new AdRequest.Builder(unitId).build(), new InterstitialAdLoadListener() {
                @Override
                public void onAdLoaded(@NonNull InterstitialAd ad) {
                    try {
                        interstitial = ad;
                        ad.setAdEventListener(new InterstitialListener(call));
                        ad.show(getActivity());
                    } catch (Exception e) {
                        closeInterstitial(call, false, e.getMessage());
                    }
                }

                @Override
                public void onAdFailedToLoad(@NonNull AdRequestError error) {
                    closeInterstitial(call, false, error.getDescription());
                }
            });
        });
    }

    private class RewardedListener implements RewardedAdEventListener {
        private final PluginCall call;
        private boolean earned = false;

        RewardedListener(PluginCall call) {
            this.call = call;
        }

        @Override
        public void onRewarded(@NonNull Reward reward) {
            earned = true;
        }

        @Override
        public void onAdDismissed() {
            closeRewarded(call, earned, null);
        }

        @Override
        public void onAdFailedToShow(@NonNull AdError error) {
            closeRewarded(call, false, error.getDescription());
        }

        @Override
        public void onAdShown() {}

        @Override
        public void onAdClicked() {}

        @Override
        public void onAdImpression(@Nullable ImpressionData data) {}
    }

    private class InterstitialListener implements InterstitialAdEventListener {
        private final PluginCall call;

        InterstitialListener(PluginCall call) {
            this.call = call;
        }

        @Override
        public void onAdDismissed() {
            closeInterstitial(call, true, null);
        }

        @Override
        public void onAdFailedToShow(@NonNull AdError error) {
            closeInterstitial(call, false, error.getDescription());
        }

        @Override
        public void onAdShown() {}

        @Override
        public void onAdClicked() {}

        @Override
        public void onAdImpression(@Nullable ImpressionData data) {}
    }

    private void closeRewarded(PluginCall call, boolean earned, String error) {
        if (rewarded != null) rewarded.setAdEventListener(null);
        rewarded = null;
        answer(call, "earned", earned, error);
    }

    private void closeInterstitial(PluginCall call, boolean shown, String error) {
        if (interstitial != null) interstitial.setAdEventListener(null);
        interstitial = null;
        answer(call, "shown", shown, error);
    }

    private interface Loading {
        void run(String unitId);
    }

    private void start(PluginCall call, String key, Loading loading) {
        String unitId = call.getString("unitId", "");
        ui(call, () -> {
            try {
                loading.run(unitId);
            } catch (Exception e) {
                answer(call, key, false, e.getMessage());
            }
        });
    }

    private void answer(PluginCall call, String key, boolean value, String error) {
        if (error != null) Logger.warn("YandexAds", key + " = false: " + error);
        JSObject ret = new JSObject();
        ret.put(key, value);
        call.resolve(ret);
    }
}
