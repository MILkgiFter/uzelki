package io.github.milkgifter.uzelki;

import android.os.Bundle;

import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(TcfPlugin.class); // выбор игрока в форме согласия (см. TcfPlugin, src/ads.js)
        registerPlugin(YandexAdsPlugin.class); // реклама Яндекса (src/ads.js)
        super.onCreate(savedInstanceState);
    }
}
