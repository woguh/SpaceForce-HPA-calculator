/**
 * Land and sea in 1.5 degree cells, 240 across by 120 down from 180W 90N.
 * Run lengths, sea first, one base-64 digit each; "_" carries 63 into the next digit.
 * Made from Natural Earth's public-domain 1:110m land outlines.
 */
const RUNS =
  '________________K9___7h2r33__X6382xo6d2s5_A1431214174yl5S3_r2j67xm3U2_t412333241frQ4jeg4Z3GoP2jf_l4131112231226hmO2926w7' +
  '2p2d1m138622cd8cL33731B2duf64213b111251479kt9i1431V7547z4242142264afug323218131_a126R685dwi3i1_8324R11472178c6h6364_HL22' +
  '125597d2i72_FbM613332b5w82_w18cb1zb6f2w92_r55i5aub622K84_h212242q111drbaB1b35_ec3p1iu7aB272133_fc5l1mw2fx11271411_ee4H12' +
  'v2gv2133_t93Mv1fz42_t91OF22A23_u11YC1243x11_v_1E71x_w_1HDl21273V_2B21G929753V32ZAF85237943R53ZzG7822624263O_8yH6a1223f3I' +
  '111282_0wI6a1322f3H4371_2uL33113b_03253_2uL21892411U4226_4rLchU83_8oMg328W61_c11lMi1_5_j11c2151LD2L_j219a1Jv292K_l118a21' +
  '1Fx194H_m127Tx29227y_r6Sz2d7w21_q5c1FA1e6d2e_w55263CA2ca949_B533a2zA2bb77812_A8MB29c68892_u126JB27e5911781_z6ID14h3c871_' +
  'C2JFk3d791_B17111AD32h2g39111_B15216wHh2h1_P12cvGk1b2f2_FdvFk1d1f1_Fht63tw12282_LhEqw21272_LiEpy21155_JkDnB3461321_BnBmD' +
  '2457121_yoAlE335128112_usxkF351412147_ruwiH2l5_qvviI221e12661_juwhM3f41271_isxiT1f2_pryi__AqyiY441_upyj51P11532_voyj43N8' +
  '33_wmyh44Nb13_xlyg54Mh_wkAe72Lka1_kkAf53Jna1_jiDe53Ip_tfGd62Jq_sfGcSq_sfGcSq_rfIaUp_reK8Vp_rdL7W84d_rcM5Y67119_sa__48f1_' +
  'cb__57g1_ba__7211i3_98__v2_a6__e2h1_b6__e2f2_b6__u2_d5__u3_d6___J5___K4___L452___F4___M5______________________V2___K1___' +
  'M2_e4k184253a_F1_ah7K_u6_0p4U_m314A1221J2_2_41e4w_YL48qv_WvRv_Yp1122Ou__3m23Qj45__9vM9146b__0uZ923__au___pif____________' +
  '__R' +  '';

const DIGITS = '0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ-_';
export const LAND_COLUMNS = 240;
export const LAND_ROWS = 120;

export function unpackLand(): Uint8Array {
  const cells = new Uint8Array(LAND_COLUMNS * LAND_ROWS);
  let at = 0;
  let land = 0;
  for (const digit of RUNS) {
    const length = DIGITS.indexOf(digit);
    if (land) cells.fill(1, at, at + length);
    at += length;
    if (length < 63) land ^= 1;
  }
  return cells;
}
