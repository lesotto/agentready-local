import asyncio, sys, os
sys.path.insert(0, os.path.dirname(__file__))
from generate_image import generate_image
async def main():
    prompt, aspect, out = sys.argv[1], sys.argv[2], sys.argv[3]
    data = await generate_image(prompt, aspect_ratio=aspect, model="gpt_image_2_6_flare")
    open(out, "wb").write(data)
asyncio.run(main())
