# FEST SHIFT の3D素材

Blender 5.0.1 で作成したオリジナルの8シーンを使用しています。Draco圧縮した配信用のGLBと静止画は出力済みです。プレイや通常のビルドにはBlenderは不要です。

| 内容 | Blenderで編集 | ゲームで使用 |
| --- | --- | --- |
| ぱっちー、オープンカー、タイヤ、ハンドル、加速時の星 | [racer.blend](art/racer.blend) | [racer.glb](public/models/racer.glb) |
| バギー、独立した四輪とロールバー | [buggy.blend](art/buggy.blend) | [buggy.glb](public/models/buggy.glb) |
| バイク、二輪共通の操作用ハンドルと速度計 | [bike.blend](art/bike.blend) | [bike.glb](public/models/bike.glb) |
| タンデム、後席のクマとグリップ | [tandem.blend](art/tandem.blend) | [tandem.glb](public/models/tandem.glb) |
| CPU用オープンカーの軽量車体 | [racer.py](art/racer.py) の低密度設定 | [traffic.glb](public/models/traffic.glb) |
| ぱっちーの表情、眼鏡、ジャケット、胸の骨柄、紙吹雪 | [crew.blend](art/crew.blend) | [crew.glb](public/models/crew.glb) |
| 地球、月、星空、衛星、小惑星、軌道上の道路、氷の破片 | [orbit.blend](art/orbit.blend) | [orbit.glb](public/models/orbit.glb) |
| トンネル、波頭、サーフボード、噴射口と航跡 | [voyage.blend](art/voyage.blend) | [voyage.glb](public/models/voyage.glb) |
| 道路、白線、加速帯、フェス会場、観客、観覧車、空と遠景 | [harbour.blend](art/harbour.blend) | [harbour.glb](public/models/harbour.glb) |

## Blenderで編集する

1. 編集するシーンを開きます。色は各メッシュのカラー属性 `Palette` に入っています。頂点ペイントで配色を変更できます。
2. 車体の親 `Honey`、可動部の `Suspension`、`FrontL`、`FrontR`、`RearL`、`RearR`、`Boost`、ハンドルの `Controller`、空の親 `Sky` と `Celestial` の名前と原点を保ちます。コースはBlenderの +Y が進行方向、1単位が1 mです。
3. 保存後、BlenderのPythonコンソールで次を実行すると、開いているシーンだけを同名のGLBに書き出せます。

```python
import bpy
from pathlib import Path
scene_file = Path(bpy.data.filepath)
target = scene_file.parents[1] / 'public' / 'models' / scene_file.with_suffix('.glb').name
bpy.ops.export_scene.gltf(filepath=str(target), export_format='GLB', export_yup=True, export_texcoords=False, export_normals=True, export_animations=False, export_vertex_color='MATERIAL', export_cameras=False, export_lights=False, export_draco_mesh_compression_enable=True, export_draco_mesh_compression_level=6, export_draco_position_quantization=18, export_draco_normal_quantization=12)
```

[assets.ts](src/three/assets.ts) で9種類のGLBを展開し、[light.ts](src/three/light.ts) でマテリアルごとに光沢や粗さを設定します。反射には、ゲーム開始時にコースのスタート地点で撮影した周囲の景色を使います。外部のHDRIや写真素材は使用していません。走行中は車の向きに伴って映り込みの位置が変化します。影はコース上で自車を追うライトから計算します。

[crew.ts](src/three/crew.ts) は、マリン、ピザ、スーツ、ホネ柄の衣装をCPUの7台に割り当てます。布の柄は頭、胴、腕、足に分けて投影します。眼鏡や胸元はBlenderで作った立体です。目は通常の `Eyes` と笑顔の `Squeeze` を切り替えます。CPU用の軽量車体には読み込み時にオープンカーの座席、ガラスと運転手を取り付けます。

四輪の `Suspension` の下には、ぱっちーの体 `Patchy` と、両手と運転席のハンドルをまとめた `PatchyGrip` があります。`Patchy` の子の `PatchyHead` は頭の中心、`PatchyTail` は背もたれのひも通しに原点があります。各部の名前と原点を保つと、[assets.ts](src/three/assets.ts) の操舵や揺れの動きが反映されます。

運転時の脚 `SeatedFeet` とサーフボードの足 `Stance` は腰が原点です。[surf.ts](src/three/surf.ts) で両方の原点を合わせ、ボードに足を着くタイミングで座った脚を隠します。波乗り時の腕は肩を中心にして、前に伸ばした部分を短くしながら左右へ開きます。

ひもの中心線とハートの中心は [tails.json](art/tails.json) にBlender座標で記録しています。`short` は一人乗り用、`tandem` は二人乗り用です。形を変えるときはこのファイルを更新し、[patchy.py](art/patchy.py) を使って該当車種を再生成します。[物理演算](src/tail.ts) は同じ中心線を使い、[描画処理](src/three/tail.ts) が各車の `Patchy_cord` の頂点と法線を変形し、`Heart_balloon` を結び目に追従させます。

[paws.py](art/paws.py) の `DriverPawL` と `DriverPawR` は手前の操作用ハンドルに付きます。左右で共有する一続きのメッシュに親指まで造形し、握った初期姿勢から `Uncurl`、`Release` の順で開きます。肉球の模様 `PalmPrintL` と `PalmPrintR` にも同じシェイプキーを使います。[steering.py](art/steering.py) が車のリムとスポーク、[handlebar.py](art/handlebar.py) が二輪のバーを生成します。手を変えるときは `racer` と `bike` の両方を書き出します。運転席の腕は `Patchy paws` の子の `RiderPawL` と `RiderPawR` で、肩が回転中心です。

[gesture.ts](src/gesture.ts) で認識した左右の手をそれぞれ握った状態にし、[paws.ts](src/three/paws.ts) で握る姿勢と開く姿勢の間を動かします。手のひらの中心が映像の端から5%未満の範囲に入るとその側を開き、8%以上内側に戻ると握り直します。カメラの準備中と簡易描画は、[controller.ts](src/controller.ts) で正投影の画像を左右別々に切り替えます。

排気の基準点は `Boost` の原点です。マフラーの左右の間隔を変更したら、[exhaust.ts](src/three/exhaust.ts) の `pipes` も更新してください。車体の振動、排気、エンジン音は [engine.ts](src/engine.ts) の回転数に連動します。

前輪と同じ原点にある `Fork` は二輪の操舵用です。フロントフェンダーとキャリパーはこの下に置き、回転するディスクとスポークは `Front` の下に置きます。

二輪は `Lean` で車体と前後輪の `Front`、`Rear` を一緒に傾け、接地影を水平に保ちます。`Suspension` の子の `Rider` が運転席、`Passenger` が後席です。画面下の操作用ハンドルは `BikeController`、速度計の針は `SpeedNeedle` です。

[garage.ts](src/garage.ts) で退出中の車と次の車を同じ画面に置き、加減速と挨拶のタイミングを決めます。[story.ts](src/story.ts) は走行距離から読み上げ用の章とセリフ、点灯のタイミングとハートの位置を決めます。[relay.ts](src/three/relay.ts) は車の `Heart_balloon` と紙吹雪の `Paper_heart` を使います。回収後はしっぽの物理演算で動くハートが光ります。

[stage.ts](src/stage.ts) にリング、氷、ビーチボールの位置と横移動の式をまとめました。[features.ts](src/three/features.ts) はトンネルと波のGLBにあるメッシュを再利用します。横位置はレースの経過時間から求め、当たり判定と両方のレンダラーで共有します。接触時に衝突位置、左右、時刻、実際の減速幅を記録し、3Dと簡易描画で氷片とボールの軌道を共有します。画面の減速表示も同じ記録から描きます。距離や配置を変える場合は分岐との重なりに注意してください。

[mesh.worker.ts](src/three/mesh.worker.ts) は波とトンネルの頂点属性を準備した後、Three.js付属のmeshoptimizerで遠景用のインデックスを作ります。元の頂点バッファとBlenderファイルを維持します。Workerを使えない場合はメインスレッドで頂点属性だけを準備します。

[scene.ts](src/three/scene.ts) がカメラと操舵を担当します。スタート前は車の左後ろから肩越しまで一続きに移動し、宇宙では少し横に寄って地球を見せます。端末で視差効果を減らす設定が有効な場合は背面追従から始まります。

[motion.ts](src/motion.ts) は相手との距離と速度差から視線を向けるタイミングを決め、ボード前後の波高から腰と肩の動きを計算します。[portals.ts](src/three/portals.ts) では、Blenderのトンネルの中心を頂点ごとに求めてリボンを回転させます。浮遊物は同じ形ごとにまとめ、コースに沿って移動させます。これらの動きはレース時間に同期し、一時停止中は止まります。

[water.ts](src/three/water.ts) は波の高さを水面、ボード、カメラで共有します。波頭と航跡のメッシュは頂点色の赤チャンネルに泡の濃さを保持します。[noise.ts](src/three/noise.ts) の立体ノイズを水、雲、排気で共有し、[finish.ts](src/three/finish.ts) は深度を使って遠景の光を柔らかくします。ソフトウェア描画ではこの仕上げ処理を省きます。

ゴール後は [victory.ts](src/victory.ts) が記録用のレースと別に走行状態を保持し、[parade.ts](src/three/parade.ts) が斜め前からの並走と紙吹雪を制御します。長く結果を表示すると、背景をフェードさせながらゴール前後の400 mを繰り返します。

## モデリング手順から作り直す場合

[build.py](art/build.py) がBlenderのメッシュ編集機能を使って [racer.py](art/racer.py) 、[garage.py](art/garage.py) 、[harbour.py](art/harbour.py) 、[voyage.py](art/voyage.py) 、[orbit.py](art/orbit.py) と [crew.py](art/crew.py) の形状を作成します。次の操作では8つの `.blend` と9つの `.glb` が上書きされます。Blender上で加えた変更を残す場合は上の個別書き出しを使ってください。

```sh
/Applications/Blender.app/Contents/MacOS/Blender --background --factory-startup --python-exit-code 1 --python art/build.py
```

乗り物だけを再生成する場合は次のコマンドを使います。末尾の一覧にある車種のうち必要なものだけを指定できます。背景だけなら `-- harbour voyage`、表情や服の部品だけなら `-- crew` を指定します。

```sh
/Applications/Blender.app/Contents/MacOS/Blender --background --factory-startup --python-exit-code 1 --python art/build.py -- racer traffic buggy bike tandem
```

- [hardware.py](art/hardware.py) が灯火とナンバーを、[roadwheel.py](art/roadwheel.py) が前後でメッシュを共有するホイールを作ります。[powertrain.py](art/powertrain.py) には二輪のエンジン、排気管、タンデムの革鞄と荷台があります。
- [cabriolet.py](art/cabriolet.py) で運転席とフロントガラス、[patchy.py](art/patchy.py) でぱっちーの形と模様を作ります。ハンドルと両手は同じ中心座標を使います。[乗車モデルの設計と検証](scratchpad/patchy.md) も参照してください。
- [buggy.py](art/buggy.py) でバギー、[moto.py](art/moto.py) でバイクとタンデム、[passenger.py](art/passenger.py) で同乗者、[handlebar.py](art/handlebar.py) で二輪の操作用ハンドルを作ります。[各車種の設計と検証](scratchpad/garage.md) を参照してください。
- [planting.py](art/planting.py) で幹、枝、樹冠、花びら、低木を作ります。近景で加える細部のマテリアルは `Spray` です。樹冠と花びらを動かすときは、同じ位置の幹もまとめて選択します。
- [festival.py](art/festival.py) がステージ、観客、音響機材、観覧車と分岐の案内板を作ります。[stalls.py](art/stalls.py) では屋台の張り布、売り場、商品、看板を4種類作ります。[grandstand.py](art/grandstand.py) が観客席、ワイヤーを張った帆屋根、大型ビジョン、遠景の丘を作ります。[festival.ts](src/three/festival.ts) で布目やLEDの光を描き、旗と観客を動かし、ステージの照明と花火を制御します。旧市街用の `waterfront.py` と `signs.py` は読み込みません。
- [signals.ts](src/signals.ts) がコース上のピクトグラムの種類と左右を決めます。分岐には赤と緑の矢印を表示し、左右両方に加速帯を置きます。`boostLanes` は通常区間の横位置と分岐区間の基準側を決めます。
- [route.py](art/route.py) と [track.ts](src/track.ts) はコースの座標と波高を共有します。[course.json](art/course.json) の `voyage` でトンネルと海の境界を設定します。道路の分割単位に合わせて120 mの倍数を使います。
- [orbit.py](art/orbit.py) が地球、月、観測衛星、小惑星と道路を生成します。[orbit.ts](src/three/orbit.ts) では、360〜840 mの4区画を軌道上の道路に置き換え、分岐の中央壁と加速帯を残します。空の明るさは [track.ts](src/track.ts) の `orbitLight` で変化します。簡易描画用の `backdrop-orbit.webp` は [render.mjs](art/render.mjs) で535 m地点から撮影します。[設計と確認記録](scratchpad/orbit.md)も参照してください。
- [voyage.py](art/voyage.py) がトンネル、[breakers.py](art/breakers.py) が波頭、[surfboard.py](art/surfboard.py) がボードと足元を作ります。[surf.ts](src/three/surf.ts) は波打ち際で車体とボードを同時に切り替えます。前後28 mをかけてカメラ位置を移動します。[設計メモ](scratchpad/voyage.md)も参照してください。
- [harbour.py](art/harbour.py) で走路、橋脚、空と雲を作り、会場のモデルを読み込みます。[light.ts](src/three/light.ts) で日没に合わせて色を変えます。

車とコースの寸法、三角形数、比較画像は [設計書](scratchpad/blender-modeling.md) と [フェス会場とカーブ](scratchpad/festival.md)、[周回と観客席](scratchpad/encore.md) にあります。上記コマンドの `--python` 以降を `--python art/audit.py` に変えると、保存済みのBlenderシーンのメッシュ数と交差する部品を確認できます。

[course.json](art/course.json) にスタートライン、加速帯の車線、3か所の大きなカーブ、4か所の分岐と合流を記録しています。`curves` は `start` から `end` の間を sin⁴ で補間し、中央で `offset` だけ横へ移動し、`crest` だけ上がります。分岐の `start` と `end` はコース上の距離、`spread` は分岐中央での片側の横移動量、`rise` は上り側の高さ、`dip` は下り側の深さで、単位はメートルです。`skew` の正負で先に外へ張り出す側を変えます。`high` が −1 なら左、1 なら右が高くなります。変更後は `harbour`、`orbit`、`voyage` を再生成し、`npm test` で [track.ts](src/track.ts) の走行座標とGLBを照合してください。[分岐とスタートの設計](scratchpad/forks.md) も参照してください。

通常時の幅と分岐後の幅は `road` にあります。[route.py](art/route.py) の `road_edge` と [track.ts](src/track.ts) の `roadEdgeAt` が同じ補間で入口と出口を広げます。宇宙で柵のない区間は `orbitalDrops` です。横へ落ちた場合は、[race.ts](src/race.ts) の `landingX` が復帰モーションと衝突判定の両方に着地位置を渡します。[拡幅と会場モデルの確認記録](scratchpad/width.md)

[vehicles.ts](src/vehicles.ts) の `specs` で通常最高速、加速度、相対重量、ステアリングの反応、外側への流れ方を調整します。[racing-line.ts](src/racing-line.ts) は運転者ごとにカーブとスリップストリームのゲージを管理します。いずれもレースの経過時間を使い、加速の残り時間を画面に反映します。

車の寸法を変えた場合は [vehicles.ts](src/vehicles.ts) の `sides` も車種ごとに合わせます。右側のバンパーとタイヤの外形を、車体中心から右方向と前方向の距離で指定します。左側は左右対称です。ミラー、影、加速エフェクトは判定から除いています。道路の中心線、勾配、車体の向きは [track.ts](src/track.ts) で描画と衝突判定に共有しています。

## タイトル画と互換表示の更新

WebGL 2では、読み込みが終わると静止画から [scene.ts](src/three/scene.ts) の3Dプレビューに切り替わります。車の向きは [vehicles.ts](src/vehicles.ts) の `titleAngles` で静止画と共有しています。

簡易描画の姿勢は `motion-*.webp` に車種別に収めています。1段目は陸上の横顔、2段目は海上の横顔、3〜6段目は波乗り中の体重移動です。モデルや動きを変えたときは、下記の手順で一緒に書き出します。

[render.mjs](art/render.mjs) がゲームと同じモデルからタイトル画、選択ボタンの画像、WebGL 2を使えないPC用の背面画像を出力します。背景を変更したら `backdrop-*.webp`、`harbour.webp` と `title-*.webp`、`sky.webp` を更新します。車種を変更したら対応するタイトル画と `foil-*.webp`、`select-*.webp`、背面の `car-0.webp` または `rear-*.webp` を更新します。ライバルの7枠は陸上用の `car-1.webp` から `car-7.webp` と水上用の `board-1.webp` から `board-7.webp` で、順序は [vehicles.ts](src/vehicles.ts) の `rivalGrid` と同じです。操作用ハンドルは `wheel.webp` と `bars.webp` に加え、各ファイルの `-open`、`-loose`、`-empty` と、開いた手のひら `wheel-palm.webp` も一緒に更新します。

会場と背景を更新するときは `render(true)` を使えます。マップの先頭表示用の `driver-0.webp`（自分）から `driver-7.webp`（CPU 7）も出力されます。`npm run dev` で開発サーバーを起動して `/01/` を開き、開発者ツールのコンソールで以下を実行します。出力したWebPを同名で `public/` に置きます。

```js
const { render } = await import('/art/render.mjs')
const images = await render()
for (const [filename, url] of Object.entries(images)) {
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.click()
}
```

タイトルロゴと旗は [shift.svg](public/shift.svg) と [flag.svg](public/flag.svg) にあります。旧タイトル画は `art/archive/` に保管してあり、ゲームには読み込みません。
