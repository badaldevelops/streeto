package com.qtoo.business;

import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.JSObject;

@CapacitorPlugin(name = "QtooOrderAudio")
public class QtooOrderAudioPlugin extends Plugin {
    @PluginMethod
    public void getSoundVersion(PluginCall call) {
        JSObject result = new JSObject();
        result.put("soundVersion", 3);
        call.resolve(result);
    }
}
