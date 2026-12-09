package com.qtoo.business;

import com.getcapacitor.BridgeActivity;
import android.os.Bundle;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(QtooDeviceSettingsPlugin.class);
        registerPlugin(QtooOrderAudioPlugin.class);
        super.onCreate(savedInstanceState);
    }
}
