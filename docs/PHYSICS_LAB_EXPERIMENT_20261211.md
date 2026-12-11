# APP-022 物理比較ラボ v0.2
独立実験。既存R0、姿勢ラボを変更しない。
- R0のcutSweepとstroke-cycleを再利用し、上げ局面だけ回転・全幅切削イベントの長さから帯を伸ばす。表示上限48行。体積保存は既存R0に委ねる。
- PBD方式の独自実装（距離、斜め、曲げ近似拘束、重力、円柱近似衝突）。XPBDのコンプライアンス式は未導入。固定曲線と比較可能。根元は切れ刃に固定、新しい行は根元に挿入。
- 二関節の解析IKで仮の5指を表示。Three.jsは描画に使用しCCDIKSolverは未使用。実写校正・指の衝突・握力は未実装。
- Rapier 0.12.0のWASMを使う別実験：固定円柱へ動的な刃を押し、衝突応答の有無を比較。R0切削中の接触判定にRapierを接続したわけではない。
- JoltPhysics.js 1.1.2を別ページで使用。固定長の帯を同じ初期形状からJoltの三角形柔軟体（曲げ拘束・円柱接触）と独自PBDで比較。動的な帯の追加は未接続。Ammo.js/SOFA/DiSECtは未導入。PBDの結果を実物の大根の物性と同一視しない。
- Three.js 0.180.0、Rapier、Jolt 1.1.2をCIで固定バージョンのnpmパッケージから静的配信用に取得。Three.js MIT、Rapier Apache-2.0、Jolt MIT。ライセンス通知を配信に同梱。ブラウザは同一オリジンからロード。
- 受入: Nodeで体積保存・帯根元・位相・IK長さ、ChromiumソフトウェアWebGLで起動、帯生成、Rapier初期化と衝突あり/なし、狭幅レイアウト、Jolt/PBD固定長帯の重力変形を検証。iPhone Safari実機、実写との一致、材料定数・切削抵抗・破断は未検証。
- 参照: https://rapier.rs/ ; https://github.com/dimforge/rapier.js ; https://github.com/InteractiveComputerGraphics/PositionBasedDynamics ; https://github.com/jrouwe/JoltPhysics.js
