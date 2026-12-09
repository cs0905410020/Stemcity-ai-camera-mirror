"""Isolated, cancellable FASHN evaluation worker. Install optional dependencies separately."""
import argparse
import json
import os
from pathlib import Path


def main():
    parser=argparse.ArgumentParser();parser.add_argument('--directory',type=Path,required=True);parser.add_argument('--weights',type=Path,required=True);parser.add_argument('--device',choices=['cpu','cuda'],required=True);args=parser.parse_args()
    # Set before any hub imports: never silently download at inference time.
    os.environ['HF_HUB_OFFLINE']='1';os.environ['TRANSFORMERS_OFFLINE']='1'
    from PIL import Image
    import torch
    from fashn_vton import TryOnPipeline
    torch.set_num_threads(4)
    if args.device=='cuda' and not torch.cuda.is_available():raise RuntimeError('CUDA runtime is unavailable')
    options=json.loads((args.directory/'options.json').read_text())
    pipeline=TryOnPipeline(weights_dir=str(args.weights),device=args.device)
    print('MIRROR_PROCESSING',flush=True)
    result=pipeline(person_image=Image.open(args.directory/'person.png').convert('RGB'),garment_image=Image.open(args.directory/'garment.png').convert('RGB'),category='tops',garment_photo_type='flat-lay',num_timesteps={'fast':20,'balanced':30,'high':50}[options['quality']],seed=options['seed'],num_samples=1)
    result.images[0].save(args.directory/'result.png')


if __name__=='__main__':main()
