export async function saveSvg(svg: SVGSVGElement, name: string, width: number, height: number) {
  const data = new XMLSerializer().serializeToString(svg);
  const url = URL.createObjectURL(new Blob([data], { type: "image/svg+xml;charset=utf-8" }));
  try {
    const image = new Image();
    image.width = width;
    image.height = height;
    image.src = url;
    await image.decode();
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    canvas.getContext("2d")!.drawImage(image, 0, 0, width, height);
    const link = document.createElement("a");
    link.href = canvas.toDataURL("image/png");
    link.download = name + ".png";
    link.click();
  } finally {
    URL.revokeObjectURL(url);
  }
}
