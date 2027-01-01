# MTheme 简体中文实验版 0.16.6

**0.16.6 测试更新：修复 0.16.5 的安装配额超限。** 本应用 maxDiskUsage 明确设为 40 MiB；原字体和图形 atlas 无损压缩，加载后字节完全相同。版本号提升，不动系统配额、APP ID、车型动效及依赖。停车验证。

- 优化 WOC（Waze on Cluster）地图分辨率适配与转向卡位置调整；地图保持 1:1 像素，独立转向卡居中需要地图生产端和渲染器支持 `host_card`。

本分支用于停车测试。0.16.5（关于页标识 OEM-BADGE-V5 · F97-V2）修正原厂车标在四套主题中的显示路线；不再使用文字拼接车型标志。支持原版灰色、M、M2/M3/M4/M5/M6/M8、X3M/X4M/X5M/X6M 及固件中实际存在的 CS/CSL/GTS 标志。ID8+、ID8.5 根据渲染器报告的地图源尺寸居中裁切，保持 1:1 像素；转向卡居中需支持 host_card 的渲染器和地图生产端，手机画入地图的导航卡无法单独移动。底栏模式和外温默认采用完整原厂显示，保护挡位及原厂提示，保留原版自绘布局对照选项。通用设置 → 车辆模型（ID8 / ID8+）可切换 G22 原版或 F97 X3 M LCI 亮黑原厂车模；前白后红灯组、独立左右前后门及 G22 入场曲线。新车型仍为实验功能，停车验证；G22 默认，保留原厂车辆警告。

适用于 iDrive 7，支持 ID7、ID8、ID8+ 和 ID8.5。汉化中控界面并补齐中控字库，另为仪表音乐页补充中文显示，仪表数字、英文、字体和动效沿用原版。

音乐页支持 CarPlay、蓝牙 A/B、Android Auto 和前置 USB。优先显示媒体信息中的当前歌词行，也能显示随播放变化的标题。没有歌词时显示歌名和歌手。实际内容取决于播放器、连接方式和车机固件，不联网获取歌词。

在 MGU Store 添加 GitHub 来源 `TCSF-MGU/MTheme`，分支选 `cn-0.16.3-test`，使用源码构建。需要 cluster-render 0.9.0+ 和 idrive7-renderd 2.1.7+。地图另需 Maps on cluster。请停车后安装，先停止其他仪表主题。

沿用原版应用 ID `elton_id8sport`，无法与原版并排安装。同版本可能不提示更新。保留原版随车启动默认设置。车辆信号以车机实际支持情况为准。

基于 [elton1622/MTHEMEPROVA 0.16.2](https://github.com/elton1622/MTHEMEPROVA/tree/5b9ab3bc4fb07ce3c452a0a25c891d634228dac6)，原始项目 M Track 作者 markwwd。原项目说明和许可保留如下。

---

# MTheme: four cluster themes for BMW iDrive 7

> **This is not an original project.** The original application is **[M Track by markwwd](https://github.com/markwwd/BMW-Apps)**, and full credit for it goes to its author: the application itself, its architecture, the reading of the vehicle signals and the rendering engine.
>
> This repository only contains changes to the **graphics** and to the **interface software**: the themes, the way they are drawn on the cluster, and the pages on the centre screen.

MTheme replaces the look of the digital instrument cluster on BMWs with iDrive 7 (MGU). It has four themes in one MGU Store app, and the car's driving mode button chooses between them.

| ID7 (SPORT modes) | ID8 (ECO PRO and COMFORT) |
| :---: | :---: |
| ![ID7, driving](screenshots/mview-driving.png) | ![ID8, driving](screenshots/id8.png) |

Current version: **0.16.2**.

**With a BimmerCode theme:** MTheme may also work with a cluster theme coded through BimmerCode active. It does in the car it was tested in, a BMW G22 with iDrive 7. Other cars and other codings have not been tested, so it is not guaranteed there.

**Tried in the car so far:** both themes, the doors and messages, the map page and the car page (up to 0.11.2), the torque signal (0.12.0) the opening doors on the Overview page (0.13.0) and every setting of ID8's bottom row without black boxes (0.13.1), all on the same G22. 0.14.0 has run there too: the map is right now. 0.15.0 has too: no black boxes, but the change of theme was still not even. What 0.15.1 and 0.16.0 change has only been run in the emulator.

The cluster pictures on this page come from the project's emulator, which runs the real app. What belongs to BMW (ID7's bottom row, the message bar, the car with the open door in ID7) is a stand-in there; in the car it is BMW's own. The map, the song and its cover are stand-ins too.

## Contents

- [The themes](#the-themes)
- [The pages of ID8](#the-pages-of-id8)
- [Theme by driving mode](#theme-by-driving-mode)
- [ID8's bottom row, signs and cruise control](#id8s-bottom-row-signs-and-cruise-control)
- [Doors and BMW messages](#doors-and-bmw-messages)
- [What was changed](#what-was-changed)
- [How it works](#how-it-works)
- [The app on the centre screen](#the-app-on-the-centre-screen)
- [Installation](#installation-mgu-store)
- [Before you drive](#before-you-drive)
- [Running it on a computer](#running-it-on-a-computer)
- [Credits and licence](#credits-and-licence)

## The themes

### ID7

The BMW M View layout: two rev brackets up to 6000 rpm (diesel profile), gear and speed in the middle, shift lights, coolant temperature and boost on the left, trip computer on the right, fuel and oil temperature in the lower corners.

![ID7, parked](screenshots/mview-parked.png)

### ID8

The ID8 Sport look: a slanted rev band up to 8000 rpm, gear and speed in wide figures, oil temperature and fuel. The left side is a page of its own, changed with the BC button.

![ID8, parked](screenshots/id8-parked.png)

### ID8+

After BMW M's Sport Plus view of iDrive 8: a blue band for the speed and a red one for the revs, bent round the panel, the speed and the gear on blue plates. Between them its own pages of the BC button: **Map → Music → Engine gauges → Overview** (the car with its doors) **→ Sport display → Tyres → Trip → Range → Distance → Setup**. Amber and red on the rev band begin where the *RPM* page has them.

![ID8+](screenshots/id8plus.png)

### ID8.5

After BMW M's view of iDrive 8.5: two bent bands whose light rises from red to orange, the speed and the gear outside them, fuel and coolant in the bottom row. Pages: **Map → Music**.

![ID8.5](screenshots/id85.png)

## The pages of ID8

Press the BC button on the indicator stalk and the left side of ID8 goes to its next page:

**Map → Music → Overview → Sport display → Tyres → Trip → Range → Distance → Engine**

| Map | Music |
| :---: | :---: |
| ![Map](screenshots/id8.png) | ![Music](screenshots/id8-music.png) |

| Overview | Sport display |
| :---: | :---: |
| ![Overview](screenshots/id8-overview.png) | ![Sport display](screenshots/id8-sport.png) |

| Tyres | Trip |
| :---: | :---: |
| ![Tyres](screenshots/id8-tyres.png) | ![Trip](screenshots/id8-trip.png) |

- **Map.** The phone's own map from CarPlay. MTheme does not draw it: the app **Maps on cluster** by robertnisipeanu puts it on the cluster, and MTheme gives it this place. Without that app, or without a map from the phone, the page says so.
- **Music.** The cover, title, artist and position of the song that is playing, on a background made from the cover's colours. It listens to CarPlay, Bluetooth, Android Auto and USB. Radio is not included. Nothing is sent to the player.
- **Overview.** The car drives in and stops, with ALL GOOD under it while it stands and DRIVE while it moves. If BMW has a Check Control message, it says CHECK MESSAGES instead. The picture is a white G22; it cannot be changed in the settings.
- **Sport display.** Engine power (CV) and torque (Nm). The torque is the car's own value; the power is worked out from it and the engine speed. The scales grow by themselves if the car goes beyond them.
- **Tyres.** The pressure and temperature of each tyre.
- **Trip, Range, Distance, Engine.** The values of BMW's trip computer and the engine temperatures. A tenth page, Setup, is off by default.

Every page can be switched on or off, for each theme by itself, under **Each theme > BC pages**. ID7 keeps its own pages, without Map, Overview and Sport display. Its **Music** page has the cover as a square in the right block, with the blurred cover behind it.

## Theme by driving mode

| Driving mode | Theme at first start |
| --- | --- |
| ECO PRO, COMFORT | ID8 |
| COMFORT+ | same as COMFORT |
| SPORT, SPORT INDIVIDUAL, SPORT+ | ID7 |
| ADAPTIVE | BMW cluster |

Press the driving mode button in the car and the theme follows. Every mode can be set to ID7, ID8, ID8+, ID8.5 or BMW's own cluster under **Driving modes**. A line of light comes down over the rev gauge and goes up again with the new one; gear and speed stay in view, and it is over after about a second and a half (**All themes > Movement when the driving mode changes**).

On **Home** all four themes are in sight. Tap one to keep it in every mode; press **By driving mode** to let the button choose again.

![Home](screenshots/centre/home.png)

## ID8's bottom row, signs and cruise control

ID8 draws its own bottom row over BMW's: clock, range, speed limit sign, driving mode and outside temperature. A snowflake appears at 3 °C or colder. **The gear stays BMW's own:** with anything over it, BMW's cluster draws black boxes over the theme. **All themes > Bottom row (ID8)** chooses what stands in the middle:

- **Driving mode**, with RWD, xDRIVE or 4WD beside it (**Its second field**)
- **Street**, the street name from the car's own navigation
- **Plain**, with an empty middle
- **BMW's own** row, as before 0.13.0. Choose this if anything on the cluster looks wrong.

BMW's own row can have a long street name in it, whose end reaches past the middle; ID8 covers that too, and stays 90 px clear of the gear. If a black box ever appears beside the gear, switch on **Leave the end of BMW's street**.

**The grey M** above the clock can be switched off for a car that is not an M or M Sport: **Each theme > Look and bottom row > Grey M at the bottom left (ID8)**.

**The speed limit sign** fades softly in and out while the car is over the limit. **Each theme > Look and bottom row > Sign fades over the limit** sets by how much, or switches it off.

**The cruise control and the limiter** have a box under the speed: green with the set speed while the cruise control is active, orange for the limiter, grey while either is only standing by. Both kinds of cruise control are read: the active one, which keeps a distance, and the plain one, which only holds a speed. The plain one has not been confirmed in a car yet.

## Doors and BMW messages

**ID8, a door opens.** Overview comes up by itself, the car opens the same door and the words under it say which. For the driver's door the car turns to show its other side; with both open it is seen from the front. The page goes back a moment after the doors are shut. **BC widgets > Open doors bring Overview** switches this off.

| Passenger's door | Both doors | Driver's door |
| :---: | :---: | :---: |
| ![Passenger's door](screenshots/id8-door-passenger.png) | ![Both doors](screenshots/id8-door-both.png) | ![Driver's door](screenshots/id8-door-driver.png) |

**ID7, a door opens.** The gear and the large speed leave the middle, and BMW's own 3D animation of the car shows there. The speed stays above it in small figures. After 8 seconds, or as soon as the door is closed, ID7 returns to normal. The time can be changed under **Diagnostics > BMW's car picture stays**.

![ID7 with a door open](screenshots/id7-door.png)

**ID7, a BMW message.** While a door is open, or BMW warns of 3 °C or colder, a cut opens above BMW's bottom row so that its message bar can be read in full. **Diagnostics > Cut for BMW's messages > Always open** keeps it open for every other message. ID8 does the same when its bottom row is set to BMW's own.

**Check Control messages.** When a new one appears, the theme steps aside for 15 seconds and BMW's complete cluster shows it.

**Getting out.** With the car switched off and a door open, BMW's cluster used to show for a moment before it went dark. MTheme now goes to black instead and leaves only the middle open, where BMW plays its own goodbye. **All themes > Switching off: only BMW's animation** brings back the old way. This has only been seen in the emulator: if the cluster itself takes the theme away at that moment, nothing changes.

## What was changed

The base is [M Track by markwwd](https://github.com/markwwd/BMW-Apps). On top of it, only the graphics and the interface software were changed here, version by version. The full list is in the [changelog](CHANGELOG.md).

| Version | Changes |
| --- | --- |
| **0.7.0** | The ID8 theme was added next to ID7, with a theme setting for each driving mode. |
| **0.8.0** | The app was renamed MTheme and got its own 7/8 icon. |
| **0.8.1** | The ID8 shader was split in two, because the cluster did not load it. This alone did not solve the problem in the car. |
| **0.9.0** | The way both themes are drawn was replaced (see below). ID8 loads, and the two black boxes that BMW's cluster showed over the themes are gone. Both themes were placed side by side on Home. |
| **0.10.0** | BMW's door animation shows inside ID7, BMW's messages can be read in full in both themes, and the driving mode chooses the theme again. |
| **0.11.0** | ID8 got two new pages: the phone's map, and the owner's car. |
| **0.11.1, 0.11.2** | The car drives in more smoothly, with three ways to choose from. |
| **0.12.0** | Music page and sport display in ID8, a new order of the pages, READY and DRIVE under the car, English texts in ID8, real pictures of the theme in the settings. The speed limit sign no longer flashes. |
| **0.12.1** | The music page reads the song the way the car sends it. |
| **0.13.0** | ID8: a new car on the Overview page whose doors open and shut with the real ones, its own bottom row, a sign that fades softly over the limit, a box for the cruise control and the limiter. |
| **0.13.1** | BMW's gear is never covered any more, which brought the black boxes back in 0.13.0. The car on the Overview page turns and opens its doors without a step. |
| **0.13.2** | The end of BMW's street name is covered, the plain cruise control is read, the grey M can be switched off, and switching off the car shows only BMW's goodbye. |
| **0.14.0** | A short movement from one theme to the other, the song in ID7, the map without its slanted bands, and the street's letters on one line. |
| **0.15.0** | The movement from one theme to the other in one go: both themes are with the cluster all the time, nothing of any size is sent at a change. |
| **0.15.1** | The same movement, now driven by the Cluster renderer instead of MTheme. |
| **0.16.0** | Two more themes, ID8+ and ID8.5, and settings of its own for each theme. |
| **0.16.1** | ID7's 4 drawn cleaner. |
| **0.16.2** | Figures whole at every start; both M marks sharp. |

### The black boxes and the ID8 loading problem

On the G22, two black boxes stayed over the middle of both themes, and ID8 did not load. The boxes were first put down to the BimmerCode coding, then to the theme covering BMW's bottom row. Both explanations were wrong: another app, [BMWTECH Clusters](https://github.com/bmwtechservicesuk/Clusters), showed no boxes on the same car with the same coding.

MTheme's drawing was therefore rebuilt along the same lines, with its own code:

| | Before | Since 0.9.0 |
| --- | --- | --- |
| Background | calculated live by shaders | one ready-made picture |
| Layers for ID8 | 63 (both themes loaded together) | about 15 in 0.9.0 (only the theme in use) |
| Animations run by the cluster | always active on the layers | none |
| Scene kept loaded in advance | yes | no |

These changes were made together. The cause became clear with 0.13.0, when ID8 got a bottom row of its own and the boxes came back: **BMW's cluster draws them while its gear in the bottom row is covered, even in part.** The old window left open for it ended at x 1460, but on this G22 the letter reaches x 1483 and its bars about 1542. Other authors had measured the same block on an M3 and M4 (x 1214 to 1525, [Cluster Themes](https://github.com/bimmer-lab/apps)). In 0.13.1 nothing of MTheme's was drawn from x 1214 to 1552 in that row, and the boxes were gone in the car. Since 0.13.2 ID8's own row goes on to x 1306, over the end of BMW's street name; the rest stays free, and a test checks it.

## How it works

```
 car signals  -->  MTheme (Node 8, on the head unit)  -->  cluster-render  -->  instrument cluster
 speed, rpm,       chooses the theme, works out what       sends the layers     draws them over
 gear, mode,       to show, checks that it is safe                              BMW's own cluster
 doors, tyres...   to show it
```

1. **Reading the car.** The app subscribes to signals the head unit already has: speed, engine speed, gear, driving mode, temperatures, fuel, tyres, trip data, doors and Check Control messages. Since 0.12.0 also the engine's torque and the song that is playing. It only reads. It writes nothing to the car, codes nothing and changes no firmware.
2. **Choosing the theme.** The driving mode is matched with the setting for that mode. A theme picked on Home comes before it.
3. **Drawing.** Each theme is one picture of everything that never moves, 1440 x 540, stretched over the 1920 x 720 panel. Small layers on top of it draw what does move: the rev pointers, gear, speed, gauges, tyre values and the speed limit sign. When the theme changes, the picture gets new pixels and the small layers of the other theme are removed.
4. **Leaving room for BMW.** The picture ends above BMW's bottom row, so range, clock, gear and temperature there are BMW's own in ID7. Since 0.13.0 ID8 covers that row with its own small layer, unless its setting says otherwise. The cuts for the door animation and the message bar are made by turning those pixels of the picture transparent for a while.
5. **Stepping aside.** BMW's own cluster comes back when the speed or engine speed is missing or out of date, for a new Check Control message, when a door is open above 5 km/h, when the cluster shows one of its own warnings, and when the picture or the speed cannot be drawn.

The main files, all in [`apps/elton_id8sport`](apps/elton_id8sport):

| File | What it does |
| --- | --- |
| `mt_engine.js` | Receives the signals and decides what is shown |
| `mt_modes.js` | Matches driving modes and themes |
| `mt_guard.js` | The rules for giving the display back to BMW |
| `mt_view.js`, `mt_road.js` | Turn the values into ID7 and ID8 |
| `mt_picture.js` | Sends the picture, the small layers and the cuts to the cluster |
| `mt_turn.js` | The movement from one theme to the other |
| `mt_back.js`, `mt_back_art.js` | The themes' pictures on the cluster, and where they are see-through; the second generated by `tools/bake_back.py` |
| `mt_sheet7.js` | ID7's sheets as one texture |
| `mt_pictures.js` | The ready-made pictures, generated by `tools/bake_pictures.js` |
| `mt_light_shaders.js` | The small moving parts of ID8 and the speed limit signs |
| `mt_bc.js` | The pages of the BC button and their order |
| `mt_map.js` | The place for the phone's map |
| `mt_music.js`, `mt_image.js` | The song, and its cover read from JPEG or PNG |
| `mt_drive.js`, `mt_art_g22.js` | The car driving in, turning and opening its doors, and its pictures |
| `mt_sport.js` | Power and torque |
| `mt_page.js`, `mt_preview.js` | The pages on the centre screen and the small theme pictures in them |

The documents in [`docs`](docs) were written for the original M Track. Where they describe the drawing, this page and the changelog are the current ones.

## The app on the centre screen

**Each theme** begins with the choice of the theme: its BC pages, each as a picture in the order of the button (tap one to switch it on or off), and its look and bottom row. What is set there counts for that theme alone. **All themes** has what is the same for every one. **Theme preview** shows the cluster live.

| Driving modes | Theme preview |
| :---: | :---: |
| ![Driving modes](screenshots/centre/modes.png) | ![Theme preview](screenshots/centre/preview.png) |

| All themes | RPM |
| :---: | :---: |
| ![All themes](screenshots/centre/look.png) | ![RPM](screenshots/centre/rpm.png) |

| Shift lights | Each theme |
| :---: | :---: |
| ![Shift lights](screenshots/centre/shift.png) | ![Each theme](screenshots/centre/bc.png) |

| Diagnostics | About |
| :---: | :---: |
| ![Diagnostics](screenshots/centre/diag.png) | ![About](screenshots/centre/about.png) |

## Installation (MGU Store)

1. Install **`cluster-render`** from `robertnisipeanu/idrive-apps`.
2. In **MGU Store > Sources > Add source**, add **`TCSF-MGU/MTheme`**, branch **`main`**.
3. Open **MTheme**, press **Install** (or **Update**) and restart iDrive.
4. For the map page, also install **Maps on cluster** from `robertnisipeanu/idrive-apps`. Everything else works without it.
5. Switch off or remove any other app that draws a theme on the cluster. Two of them must not draw at the same time.

If the theme does not show, the line under the buttons on **Home** says why. If the music page or the sport display stays empty, the last line under **Each theme > BC pages** says what the app hears of them.

## Before you drive

- **Check the warning lights with the car parked.** Make sure that the parking brake and seat belt lights can be seen with the theme on.
- **Auto Hold and the lane symbol are covered** by the picture. **All themes > BMW's symbols through the picture** lets them through.
- **If the speed stands still while the car is moving,** do not rely on it and go back to BMW's cluster. If the app itself hangs, the last value can stay on the display.
- To go back at any time, press **BMW cluster** on Home, or remove the app in the MGU Store.

This is an unofficial project, not made, approved or supported by BMW. Use it at your own risk.

## Running it on a computer

With Node 18 or newer, from the folder of the repository:

```sh
npm run emu
```

The cluster opens at `http://localhost:8090` and the centre screen at `http://localhost:8077`. More in [docs/EMULATOR.md](docs/EMULATOR.md).

## Credits and licence

- **[markwwd](https://github.com/markwwd/BMW-Apps)**: author of the original project, M Track. The application, its architecture, the vehicle signals and the rendering engine are the author's work.
- **[robertnisipeanu](https://github.com/robertnisipeanu/idrive-apps)**: `cluster-render`, which puts the layers on the cluster, and Maps on cluster, which brings the phone's map.
- **[Paget96](https://github.com/Paget96/Paget96-Garage)**: Paget96-Garage, from which the names of the media player's signals were learned. No code was copied.
- **[bmwtechservicesuk](https://github.com/bmwtechservicesuk/Clusters)**: BMWTECH Clusters, whose way of drawing was the model for version 0.9.0. No code was copied.
- **[WoodyCode23](https://github.com/WoodyCode23/bimmerapps)**: the HUD app, which showed in what form the car sends the song's title. No code was copied.

The licence is [MIT](LICENSE). Third-party parts are listed in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md). BMW, iDrive and M are trademarks of BMW AG.
