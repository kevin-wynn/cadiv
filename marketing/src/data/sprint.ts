// Illustrative one-second power samples from the end of the Curitiba example.
export const watts = [
  194,215,195,182,190,176,186,195,234,256,248,267,230,259,288,270,236,195,162,173,
  188,221,254,235,249,271,249,241,236,248,231,261,272,294,323,365,312,322,333,277,
  257,301,335,433,502,641,705,738,786,811,769,722,685,640,613,560,334,87,51,36,28
];
export const finish = 49;
export function moment(at: number) {
  return at < 8 ? "In the wheels" : at < 16 ? "Moving up" : at < 32 ? "Sitting in" :
    at < 43 ? "The lead-out" : at < 56 ? "Final sprint" : "Over the line";
}
export const time = (n: number) => n === 60 ? "01:00" : "00:" + String(n).padStart(2,"0");
