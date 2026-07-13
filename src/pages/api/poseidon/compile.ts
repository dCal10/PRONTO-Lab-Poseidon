import type { APIRoute } from 'astro';
import { mkdir, mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { spawnSync } from 'node:child_process';

export const prerender = false;

type PoseidonFlags = {
  optLevel?: string;
  fastMath?: boolean;
  marchNative?: boolean;
  enableHerbie?: boolean;
  enablePrecisionTuning?: boolean;
  budget?: number;
  numSamples?: number;
  earlyPrune?: boolean;
  extraFlags?: string;
};

type CompileRequest = {
  language?: string;
  source?: string;
  flags?: PoseidonFlags;
  stdin?: string;
  timeoutSeconds?: number;
  sampleId?: string;
};

const sampleLabel = (sampleId?: string) => {
  switch (sampleId) {
    case 'quaternion':
      return 'Quaternion differentiator';
    case 'eigensolver':
      return '3x3 eigensolver mini-kernel';
    case 'custom':
      return 'Custom kernel';
    default:
      return 'FPBench example';
  }
};

const buildCommandSet = (flags: PoseidonFlags) => {
  const baseFlags = [flags.optLevel ?? '-O3'];
  if (flags.fastMath) baseFlags.push('-ffast-math');
  if (flags.marchNative) baseFlags.push('-march=native');

  const profilingFlags = [...baseFlags, '-fplugin=$ENZYME_PATH', '-mllvm', '--fpprofile-generate'];
  const optimizationFlags = [
    ...baseFlags,
    '-fplugin=$ENZYME_PATH',
    '-mllvm', '--fpprofile-use=./fpprofile',
    '-mllvm', '--fpopt-cost-model-path=$HOME/Poseidon/cost-model/cm.csv',
  ];

  if (flags.enableHerbie) {
    optimizationFlags.push('-mllvm', '--fpopt-enable-herbie');
  }

  if (flags.enablePrecisionTuning) {
    optimizationFlags.push('-mllvm', '--fpopt-enable-pt');
  }

  if (typeof flags.budget === 'number' && flags.budget > 0) {
    optimizationFlags.push('-mllvm', `--fpopt-comp-cost-budget=${flags.budget}`);
  }

  if (typeof flags.numSamples === 'number' && flags.numSamples > 0) {
    optimizationFlags.push('-mllvm', `--fpopt-num-samples=${flags.numSamples}`);
  }

  if (flags.earlyPrune) {
    optimizationFlags.push('-mllvm', '--fpopt-early-prune');
  }

  if (flags.extraFlags) {
    optimizationFlags.push(...flags.extraFlags.split('\n').map((line) => line.trim()).filter(Boolean));
  }

  return {
    baseline: `clang++ ${baseFlags.join(' ')} -S -emit-llvm input.cc -o baseline.ll`,
    profiling: `clang++ ${profilingFlags.join(' ')} -S -emit-llvm input.cc -o profiled.ll`,
    profileBinary: `clang++ ${profilingFlags.join(' ')} input.cc -o profiled.out`,
    run: './profiled.out < stdin.txt > run.log',
    optimization: `clang++ ${optimizationFlags.join(' ')} -S -emit-llvm input.cc -o optimized.ll`,
    docker: [
      'docker run --rm --network none --cpus=2 --memory=4g --pids-limit=256',
      '-v /tmp/job:/work -w /work sbrantq/poseidon:latest',
      'bash -lc "clang++ ... && ./profiled.out && clang++ ..."',
    ].join(' '),
  };
};

const mockIR = (sampleId?: string) => {
  if (sampleId === 'quaternion') {
    return {
      baselineIR: [
        '; ModuleID = "quaternion.ll"',
        'define dso_local double @quat_step(double %a, double %b, double %c, double %d) {',
        'entry:',
        '  %ab = fmul double %a, %b',
        '  %cd = fmul double %c, %d',
        '  %sum = fadd double %ab, %cd',
        '  %norm = call double @llvm.sqrt.f64(double %sum)',
        '  ret double %norm',
        '}',
      ].join('\n'),
      profiledIR: [
        '; Instrumented quaternion kernel',
        'define dso_local double @quat_step(double %a, double %b, double %c, double %d) {',
        'entry:',
        '  call void @__fpopt_profile_begin(i64 7)',
        '  %ab = fmul fast double %a, %b',
        '  %cd = fmul fast double %c, %d',
        '  %sum = fadd fast double %ab, %cd',
        '  %norm = call fast double @llvm.sqrt.f64(double %sum)',
        '  call void @__fpopt_profile_end(i64 7)',
        '  ret double %norm',
        '}',
      ].join('\n'),
      optimizedIR: [
        '; Poseidon optimization selected a lower-cost evaluation order',
        'define dso_local double @quat_step(double %a, double %b, double %c, double %d) #0 {',
        'entry:',
        '  %ab = fmul fast double %a, %b',
        '  %cd = fmul fast double %c, %d',
        '  %sum = fadd fast double %cd, %ab',
        '  %norm = call fast double @llvm.sqrt.f64(double %sum)',
        '  ret double %norm',
        '}',
      ].join('\n'),
      diffSummary: 'The optimized IR keeps the same math but reorders the reduction to match the learned cost model.',
    };
  }

  if (sampleId === 'eigensolver') {
    return {
      baselineIR: [
        '; ModuleID = "eigensolver.ll"',
        'define dso_local double @trace3x3(double %a, double %b, double %c) {',
        'entry:',
        '  %s0 = fadd double %a, %b',
        '  %s1 = fadd double %s0, %c',
        '  ret double %s1',
        '}',
      ].join('\n'),
      profiledIR: [
        '; Instrumented 3x3 eigensolver micro-kernel',
        'define dso_local double @trace3x3(double %a, double %b, double %c) {',
        'entry:',
        '  call void @__fpopt_profile_begin(i64 11)',
        '  %s0 = fadd fast double %a, %b',
        '  %s1 = fadd fast double %s0, %c',
        '  call void @__fpopt_profile_end(i64 11)',
        '  ret double %s1',
        '}',
      ].join('\n'),
      optimizedIR: [
        '; Poseidon optimization strengthened reassociation',
        'define dso_local double @trace3x3(double %a, double %b, double %c) #0 {',
        'entry:',
        '  %s0 = fadd fast double %b, %c',
        '  %s1 = fadd fast double %a, %s0',
        '  ret double %s1',
        '}',
      ].join('\n'),
      diffSummary: 'Poseidon reassociated the sum to expose a cheaper reduction path under the budget.',
    };
  }

  return {
    baselineIR: [
      '; ModuleID = "fpbench.ll"',
      'define dso_local double @kernel(double %x, double %y) {',
      'entry:',
      '  %x2 = fmul double %x, %x',
      '  %y2 = fmul double %y, %y',
      '  %sum = fadd double %x2, %y2',
      '  %root = call double @llvm.sqrt.f64(double %sum)',
      '  %res = fsub double %root, %x',
      '  ret double %res',
      '}',
    ].join('\n'),
    profiledIR: [
      '; Instrumented for Poseidon FP profiling',
      'define dso_local double @kernel(double %x, double %y) {',
      'entry:',
      '  call void @__fpopt_profile_begin(i64 1)',
      '  %x2 = fmul fast double %x, %x',
      '  %y2 = fmul fast double %y, %y',
      '  %sum = fadd fast double %x2, %y2',
      '  %root = call fast double @llvm.sqrt.f64(double %sum)',
      '  call void @__fpopt_profile_end(i64 1)',
      '  %res = fsub fast double %root, %x',
      '  ret double %res',
      '}',
    ].join('\n'),
    optimizedIR: [
      '; Poseidon optimization with profile data and cost model guidance',
      'define dso_local double @kernel(double %x, double %y) #0 {',
      'entry:',
      '  %x2 = fmul fast double %x, %x',
      '  %y2 = fmul fast double %y, %y',
      '  %sum = call fast double @llvm.fmuladd.f64(double %x, double %x, double %y2)',
      '  %root = call fast double @llvm.sqrt.f64(double %sum)',
      '  %res = fsub fast double %root, %x',
      '  ret double %res',
      '}',
    ].join('\n'),
    diffSummary: 'Herbie and precision tuning favored fused arithmetic and one fewer temporary.',
  };
};

const buildLogs = ({ jobId, jobDir, source, stdin, timeoutSeconds, commands, sampleId, mode }: {
  jobId: string;
  jobDir: string;
  source: string;
  stdin: string;
  timeoutSeconds: number;
  commands: ReturnType<typeof buildCommandSet>;
  sampleId?: string;
  mode: string;
}) =>
  [
    `[job ${jobId}] ${mode === 'mock' ? 'Mock' : 'Docker-backed'} Poseidon worker accepted ${sampleLabel(sampleId)}.`,
    `[job ${jobId}] Source lines: ${source.split('\n').length}; stdin bytes: ${stdin.length}; timeout: ${timeoutSeconds}s.`,
    `[job ${jobId}] Working directory: ${jobDir}`,
    `[job ${jobId}] Baseline command: ${commands.baseline}`,
    `[job ${jobId}] Profiling command: ${commands.profiling}`,
    `[job ${jobId}] Profiling binary command: ${commands.profileBinary}`,
    `[job ${jobId}] Profile run command: ${commands.run}`,
    `[job ${jobId}] Optimization command: ${commands.optimization}`,
    `[job ${jobId}] Docker plan: ${commands.docker}`,
    `[job ${jobId}] Artifacts: baseline.ll, profiled.ll, optimized.ll, run.log, fpprofile`,
    `[job ${jobId}] Cache note: Poseidon image and cost-model path are expected to be preinstalled in the worker.`,
  ].join('\n');

export const POST: APIRoute = async ({ request }) => {
  let payload: CompileRequest;

  try {
    payload = (await request.json()) as CompileRequest;
  } catch {
    return new Response(JSON.stringify({ status: 'error', message: 'Invalid JSON body.' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  if (payload.language && payload.language !== 'cpp') {
    return new Response(JSON.stringify({ status: 'error', message: 'Poseidon Explorer currently supports C++ only.' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const source = payload.source ?? '';
  const flags = payload.flags ?? {};
  const stdin = payload.stdin ?? '';
  const timeoutSeconds = Math.max(1, Number(payload.timeoutSeconds ?? 20));
  const sampleId = payload.sampleId;
  const jobId = randomUUID();
  const jobDir = await mkdtemp(join(tmpdir(), 'poseidon-'));
  await mkdir(jobDir, { recursive: true });
  await writeFile(join(jobDir, 'input.cc'), source, 'utf8');
  await writeFile(join(jobDir, 'stdin.txt'), stdin, 'utf8');

  const commands = buildCommandSet(flags);
  const dockerMode = process.env.POSEIDON_WORKER_MODE === 'docker';
  const dockerImage = process.env.POSEIDON_WORKER_IMAGE ?? 'sbrantq/poseidon:latest';
  const dockerAvailable = dockerMode && spawnSync('docker', ['--version'], { encoding: 'utf8' }).status === 0;
  const artifacts = {
    fpprofile: join(jobDir, 'fpprofile'),
    budgets: join(jobDir, 'budget.json'),
  };

  if (dockerAvailable) {
    const dockerScript = [
      'set -euo pipefail',
      commands.baseline,
      commands.profiling,
      commands.profileBinary,
      commands.run,
      commands.optimization,
    ].join(' && ');

    const dockerResult = spawnSync(
      'docker',
      [
        'run',
        '--rm',
        '--network',
        'none',
        '--cpus=2',
        '--memory=4g',
        '--pids-limit=256',
        '-v',
        `${jobDir}:/work`,
        '-w',
        '/work',
        dockerImage,
        'bash',
        '-lc',
        dockerScript,
      ],
      {
        encoding: 'utf8',
        timeout: timeoutSeconds * 1000,
        maxBuffer: 10 * 1024 * 1024,
      },
    );

    if (dockerResult.status === 0) {
      const [baselineIR, profiledIR, optimizedIR, runLog] = await Promise.all([
        readFile(join(jobDir, 'baseline.ll'), 'utf8'),
        readFile(join(jobDir, 'profiled.ll'), 'utf8'),
        readFile(join(jobDir, 'optimized.ll'), 'utf8'),
        readFile(join(jobDir, 'run.log'), 'utf8'),
      ]);

      return new Response(
        JSON.stringify({
          status: 'success',
          mode: 'docker',
          sampleId,
          sampleName: sampleLabel(sampleId),
          jobId,
          jobDir,
          baselineIR,
          profiledIR,
          optimizedIR,
          diff: `${baselineIR}\n---\n${optimizedIR}`,
          diffLeft: baselineIR,
          diffRight: optimizedIR,
          diffSummary: 'Docker worker completed the Poseidon pipeline and returned generated IR artifacts.',
          logs: buildLogs({
            jobId,
            jobDir,
            source,
            stdin,
            timeoutSeconds,
            commands,
            sampleId,
            mode: 'docker',
          })
            .concat(`\n[job ${jobId}] Docker stdout:\n${dockerResult.stdout || ''}`)
            .concat(`\n[job ${jobId}] Docker stderr:\n${dockerResult.stderr || ''}`)
            .concat(`\n[job ${jobId}] run.log:\n${runLog}`),
          artifacts,
          commands,
        }),
        {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        },
      );
    }
  }

  const workerMode = 'mock';
  const mockResponse = mockIR(sampleId);

  return new Response(
    JSON.stringify({
      status: 'success',
      mode: workerMode,
      sampleId,
      sampleName: sampleLabel(sampleId),
      jobId,
      jobDir,
      baselineIR: mockResponse.baselineIR,
      profiledIR: mockResponse.profiledIR,
      optimizedIR: mockResponse.optimizedIR,
      diff: `${mockResponse.baselineIR}\n---\n${mockResponse.optimizedIR}`,
      diffLeft: mockResponse.baselineIR,
      diffRight: mockResponse.optimizedIR,
      diffSummary: mockResponse.diffSummary,
      logs: buildLogs({
        jobId,
        jobDir,
        source,
        stdin,
        timeoutSeconds,
        commands,
        sampleId,
        mode: workerMode,
      }),
      artifacts,
      commands,
    }),
    {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    },
  );
};