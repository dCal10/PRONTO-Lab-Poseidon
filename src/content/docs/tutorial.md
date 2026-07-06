---
title: Tutorial
description: Beginner-friendly Poseidon workflows for reproducing artifact results and trying a new program.
---

# Tutorial

These tutorials use commands from the Poseidon README. The Docker workflow is the recommended path for reproducing artifact figures.

:::tip
Use Docker first if your goal is artifact reproduction. Building LLVM, Enzyme, and Poseidon from source can take significant time.
:::

## Tutorial 1: Reproduce Quaternion Differentiator / Figure 10 using Docker

Start the pre-built container:

```bash
sudo docker run -it sbrantq/poseidon:latest /bin/bash
```

Run the Quaternion Differentiator ablation:

```bash
cd $HOME/Poseidon/dquat
python3 run_ablation.py
```

The plot is saved to:

```text
dquat.png
```

To copy the plot to the host machine:

```bash
sudo docker ps -a  # Find container ID
sudo docker cp <container_id>:/root/Poseidon/dquat/dquat.png .
```

## Tutorial 2: Reproduce other artifact results

The README lists the following reproduction targets.

### FPBench Cost Model Ablation Study (Figure 9)

```bash
cd $HOME/Poseidon/FPBench/ablations
python3 ablation.py
```

The plot is saved to:

```text
plots/fptaylor-extra-ex11-ablation.png
```

Copy it to the host:

```bash
sudo docker cp <container_id>:/root/Poseidon/FPBench/ablations/plots/fptaylor-extra-ex11-ablation.png .
```

### LULESH (Figure 13)

```bash
cd $HOME/Poseidon/lulesh
python3 ablation.py
```

The plot is saved to:

```text
lulesh.png
```

Copy it to the host:

```bash
sudo docker cp <container_id>:/root/Poseidon/lulesh/lulesh.png .
```

The README notes that the 0-ULP result is hardware-dependent. To find the optimal configuration for your hardware after regenerating the cost model:

```bash
cd $HOME/Poseidon/lulesh
make && python3 run.py
python3 benchmark.py --sample-percent 10
```

### 3x3 Eigensolver (TABLE I)

```bash
cd $HOME/Poseidon/eig
python3 run_cases.py
```

Copy the output files to the host:

```bash
sudo docker cp <container_id>:/root/Poseidon/eig/biased.txt .
sudo docker cp <container_id>:/root/Poseidon/eig/equal.txt .
```

TABLE I entries can be found in these output files. The Poseidon README points to `eig/README.md` for interpreting the output.

### Full FPBench run

```bash
cd $HOME/Poseidon/FPBench/experiments
python3 run-all.py
python3 run.py --analytics
```

This displays maximum speedups for each error threshold and accuracy-improvement statistics.

### Full LULESH run

```bash
cd $HOME/Poseidon/lulesh
make
python3 run.py
python3 benchmark.py
```

:::warning
The full LULESH run can take several hours and is not required to reproduce Figure 13.
:::

## Tutorial 3: Use Poseidon on your own program

This workflow follows the "Reusing This Artifact" section of the README.

### 1. Set paths

Configure the paths to custom builds of LLVM and Enzyme:

```bash
export CLANG_PATH=<...>/llvm-project/build/bin
export ENZYME_PATH=<...>/Enzyme/build/Enzyme/ClangEnzyme-X.so
export PROFILER_PATH=<...>/Enzyme/build/Enzyme
```

### 2. Compile with profiling enabled

```bash
$CLANG_PATH/clang++ -O3 -ffast-math -march=native \
    -fplugin=$ENZYME_PATH \
    -mllvm --fpprofile-generate \
    -L $PROFILER_PATH -lEnzymeFPProfile \
    your_program.cc -o your_program_prof
```

### 3. Run the profiled binary

```bash
./your_program_prof <your_arguments>
```

This creates an `fpprofile` directory.

### 4. Recompile with the profile and cost model

```bash
$CLANG_PATH/clang++ -O3 -ffast-math -march=native \
    -fplugin=$ENZYME_PATH \
    -mllvm --fpprofile-use=./fpprofile \
    -mllvm --fpopt-cost-model-path=$HOME/Poseidon/cost-model/cm.csv \
    your_program.cc -o your_program_opt
```

The optimized program is written as:

```text
your_program_opt
```

### 5. Compare baseline and optimized output

Run the original and optimized binaries on representative inputs. Compare runtime and output accuracy against your chosen reference.

:::note
The first optimization run invokes external tools such as Herbie and performs a full dynamic-programming solve. Results are cached in `cache` by default, so later runs can be faster.
:::

### Optional: explore budgets

The first compilation generates:

```text
cache/budgets.txt
```

Recompile with different values from this file:

```bash
# TODO: Insert a benchmark-specific full compile command once your project chooses output names and budget values.
```

Use `--fpopt-comp-cost-budget` to select a specific cost budget.
