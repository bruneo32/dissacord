# Tauri application for Dissacord
Welcome to hunger games

> This is intended to build in a **Debian** based system. Use **WSL2** if you're on Windows.

# Table of contents
- [Setup](#setup)
- [Launch](#launch)
  - [Test in Android emulator](#test-in-android-emulator)
- [Build](#build)
  - [Build for Windows](#build-for-windows)
  - [Build for Android](#build-for-android)
- [Setup for Android (Pro)](#setup-for-android-pro)
  - [Setup Emulator](#setup-emulator)

# Setup
```sh
# Install dependencies
sudo apt update
sudo apt install -y pkg-config curl build-essential libssl-dev libsoup-3.0-dev libjavascriptcoregtk-4.1-dev libwebkit2gtk-4.1-dev
# Install node and npm using NVM
wget -qO- https://raw.githubusercontent.com/nvm-sh/nvm/master/install.sh | bash
nvm install 20.12.2 && nvm use 20.12.2
# Install rust
curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh
# Reload bash (node and rust will be available)
source $HOME/.bashrc
# Install tauri and angular
npm install -g @angular/cli@19.2.4
npm install -g @tauri-apps/cli@2.4.0

# Install node dependencies
npm install
# Install rust dependencies
cd src-tauri && cargo fetch
```

# Launch
First time, it's gonna take a while.

- From vscode: `Ctrl + F5`
- From terminal: `npm run tauri:dev`

## Test in Android emulator
First, you need to [Setup for Android](#setup-for-android-pro) and [Setup Emulator](#setup-emulator)
> Note that takes some time to the emulator to receive the application
- From vscode: `Ctrl + Shift + B` -> `Tauri: Dev Android`
- From terminal: `npm run tauri:dev:android`

# Build
- From vscode: `Ctrl + Shift + B` -> `Tauri: Build`
- From terminal: `npm run tauri:build`

Outputs in: `src-tauri/target/release/bundle/`

## Build for Windows
```sh
# Install dependencies
sudo apt install mingw-w64 nsis
rustup target add x86_64-pc-windows-gnu
```

- From vscode: `Ctrl + Shift + B` -> `Tauri: Build Windows`
- From terminal: `npm run tauri:build:windows`

Outputs in: `src-tauri/target/x86_64-pc-windows-gnu/release/bundle`

## Build for Android
First, you need to [Setup for Android](#setup-for-android-pro)

### Build
```sh
npm run tauri:build:android
```

### Optimize Android APK (Mandatory)
```sh
cd src-tauri/gen/android/app/build/outputs/apk/universal/release
zipalign -v -p 4 app-universal-release-unsigned.apk application.aligned.apk
```
### Sign APK (mandatory)
First time, generate keystore (change: my-keystore.keystore, name_alias)
```sh
keytool -genkey -v -keystore my-keystore.keystore -alias name_alias -keyalg RSA -validity 10000
```

Actual sign (change: my-keystore.keystore, password)
```sh
apksigner sign --ks "my-keystore.keystore" --ks-pass pass:password --v1-signing-enabled true --v2-signing-enabled true --out dissacord.apk application.aligned.apk
```

# Setup for Android (Pro)
This is going hurt

### Install Android dependencies
```sh
sudo apt update
sudo apt install -y openjdk-17-jdk cmake ninja-build
```

### Setup Android SDK
```sh
wget https://dl.google.com/android/repository/commandlinetools-linux-11076708_latest.zip -P /tmp
unzip /tmp/commandlinetools-linux-* -d $HOME/Android/
```

### Setup PATH variables
```sh
export JAVA_HOME=/usr/lib/jvm/java-17-openjdk-amd64
export ANDROID_HOME=$HOME/Android
export NDK_HOME=$HOME/Android/ndk/26.1.10909125
export PATH=$PATH:$JAVA_HOME/bin:$ANDROID_HOME/cmdline-tools/bin:$ANDROID_HOME/platform-tools:$ANDROID_HOME/build-tools/33.0.2:$ANDROID_HOME/emulator
```
For permanent changes, add them to `.bashrc`
```sh
echo >> $HOME/.bashrc
echo "# Android" >> $HOME/.bashrc
echo "export JAVA_HOME=/usr/lib/jvm/java-17-openjdk-amd64" >> $HOME/.bashrc
echo "export ANDROID_HOME=\$HOME/Android" >> $HOME/.bashrc
echo "export NDK_HOME=\$HOME/Android/ndk/26.1.10909125" >> $HOME/.bashrc
echo "export PATH=\$PATH:\$JAVA_HOME/bin:\$ANDROID_HOME/cmdline-tools/bin:\$ANDROID_HOME/platform-tools:\$ANDROID_HOME/build-tools/33.0.2:\$ANDROID_HOME/emulator" >> $HOME/.bashrc
source $HOME/.bashrc
```

### Install Android components
```sh
sdkmanager --sdk_root=$ANDROID_HOME "platforms;android-33" "build-tools;33.0.2" "ndk;26.1.10909125" "platform-tools" "cmake;3.22.1"
```

### Accept licenses (interactive)
```sh
sdkmanager --sdk_root=$ANDROID_HOME --licenses
```

### Add Rust Android targets
```sh
rustup target add aarch64-linux-android armv7-linux-androideabi i686-linux-android x86_64-linux-android
```

### Generate android project
```sh
tauri android init
```

### Hotfix
I don't know why, but this fixed my build
```sh
cd src-tauri
ln -srf ../node_modules/@tauri-apps/cli/tauri.js tauri
```

## Setup Emulator

### Install Emulator Component
```sh
sdkmanager --sdk_root=$ANDROID_HOME "emulator"
```

### Install a System Image
```sh
sdkmanager --sdk_root=$ANDROID_HOME "system-images;android-33;default;x86_64"
```

### Create an AVD (Android Virtual Device)
Replace `myEmulator` with whatever you want
*Be patient in this step*
```sh
avdmanager create avd --force -n myEmulator -k "system-images;android-33;default;x86_64"
```

### Launch the Emulator
```sh
ANDROID_SDK_ROOT=$ANDROID_HOME emulator -avd myEmulator
```
> This step gave a problem that I had to resolve editing `~/.android/avd/myEmulator.ini`.
> Sanitizing this line from `image.sysdir.1 = Android/system-images/android-33/default/x86_64/` to `image.sysdir.1 = system-images/android-33/default/x86_64/`

### Verify the Emulator is Running
```sh
adb devices
```
