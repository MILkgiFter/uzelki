package io.github.milkgifter.uzelki;

import android.content.SharedPreferences;
import android.preference.PreferenceManager;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

// Выбор игрока в форме согласия Google (UMP, стандарт IAB TCF v2): форма сохраняет его в общих настройках
// приложения, ключ IABTCF_PurposeConsents — строка из 0/1 по целям (1-й символ — цель 1 «хранение на устройстве»).
// Статус UMP «OBTAINED» значит только «выбор сделан», поэтому согласие на аналитику читаем отсюда (src/ads.js).
@CapacitorPlugin(name = "Tcf")
public class TcfPlugin extends Plugin {
    @PluginMethod
    public void getPurposeConsents(PluginCall call) {
        String value = "";
        try {
            SharedPreferences prefs = PreferenceManager.getDefaultSharedPreferences(getContext());
            value = prefs.getString("IABTCF_PurposeConsents", "");
        } catch (Exception e) {
            // нет строки или другой тип — считаем, что согласия нет
        }
        JSObject ret = new JSObject();
        ret.put("value", value == null ? "" : value);
        call.resolve(ret);
    }
}
