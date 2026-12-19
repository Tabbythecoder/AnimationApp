from PIL import Image, ImageDraw
import sys

im = Image.new("RGBA", (320, 180), "white")
d = ImageDraw.Draw(im)
d.ellipse((110, 40, 210, 140), fill="black")
d.line((20, 10, 20, 170), fill="black", width=2)
im.save(sys.argv[1])
