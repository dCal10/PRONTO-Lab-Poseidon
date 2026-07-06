---
title: Install
description: Install Poseidon using Docker or build it from source.
---

# Install

## Docker install

Docker is recommended for reproducing the published artifact results.

```bash
sudo docker run -it sbrantq/poseidon:latest /bin/bash
```

To copy results from the container to the host machine:

```bash
sudo docker ps -a  # Find container ID
sudo docker cp <container_id>:/root/Poseidon/<path_to_file> <host_destination>
```

:::note
The container ships cached outputs from external tools, including Herbie caches under `eig/cache-*` and `lulesh/cache`, plus RAPTOR-derived gold files under `dquat/dquat_gold.txt` and `eig/eig_gold.txt`. The README describes these as auxiliary, not Poseidon's results.
:::

## Build from source

### Prerequisites

Install system packages:

```bash
sudo apt install build-essential cmake ninja-build libmpfr-dev
```

Install Python dependencies:

```bash
pip install lit numpy matplotlib tqdm
```

Also install:

- Racket
- Rust
- LLVM, built from the repository submodule
- Enzyme, built with Poseidon enabled

### Clone and initialize submodules

```bash
git clone https://github.com/PRONTOLab/Poseidon.git
cd Poseidon
git submodule update --init --recursive llvm-project Enzyme
```

:::note
The project request mentions `git submodule update --init --recursive`. The current README uses the narrower command above, targeting `llvm-project` and `Enzyme`.
:::

### Build LLVM

```bash
cd llvm-project
mkdir build && cd build
cmake -G Ninja \
  -DLLVM_ENABLE_PROJECTS="clang" \
  -DLLVM_ENABLE_LLD=ON \
  -DLLVM_TARGETS_TO_BUILD="X86" \
  -DCMAKE_BUILD_TYPE=Release \
  ../llvm
ninja
cd ../..
```

### Build Enzyme with Poseidon enabled

```bash
cd Enzyme
mkdir build && cd build
cmake -G Ninja ../enzyme/ \
  -DLLVM_DIR=<...>/Poseidon/llvm-project/build/lib/cmake/llvm \
  -DLLVM_EXTERNAL_LIT=$(which lit) \
  -DCMAKE_BUILD_TYPE=Release \
  -DENABLE_POSEIDON=ON \
  -DCMAKE_C_COMPILER=<...>/Poseidon/llvm-project/build/bin/clang \
  -DCMAKE_CXX_COMPILER=<...>/Poseidon/llvm-project/build/bin/clang++
ninja
cd ../..
```

Replace `<...>` with the path to your Poseidon clone.

### Regenerate the cost model

The cost model is hardware-specific. To regenerate it for your machine:

```bash
cd $HOME/Poseidon/cost-model
python3 microbm.py
cp results.csv cm.csv
```

## Troubleshooting

:::tip
Docker is the easiest path for artifact reproduction.
:::

:::warning
Building from source can take significant time because LLVM and Enzyme are built locally.
:::

- Paths to LLVM, Enzyme, and profiler libraries must be correct.
- Cached Herbie and other external-tool outputs may already exist in the Docker image.
- If performance numbers differ from the paper artifact, regenerate the hardware-specific cost model.
