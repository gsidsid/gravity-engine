//! Assemble a small convex program and validate the solution independently.
//! Clarabel owns all optimization iterations, factorization and termination.
use crate::{Diagnostics, Tuning, Wrench};
use clarabel::{
    algebra::CscMatrix,
    solver::{
        DefaultSettings, DefaultSolver, IPSolver, NonnegativeConeT, SecondOrderConeT, SolverStatus,
    },
};

pub(super) struct Variable {
    pub output: Wrench,
    pub linear: f64,
    pub quadratic: f64,
}

pub(super) struct Problem {
    variables: Vec<Variable>,
    bounds: Vec<(Vec<f64>, f64)>,
    cones: Vec<Vec<Vec<f64>>>,
}

impl Problem {
    pub fn new(variables: Vec<Variable>) -> Self {
        Self {
            variables,
            bounds: vec![],
            cones: vec![],
        }
    }
    pub fn row(&self) -> Vec<f64> {
        vec![0.; self.variables.len()]
    }
    pub fn bound(&mut self, i: usize, lo: f64, hi: f64) {
        let mut row = self.row();
        row[i] = 1.;
        self.limit(row.clone(), hi);
        row[i] = -1.;
        self.limit(row, -lo);
    }
    pub fn limit(&mut self, row: Vec<f64>, rhs: f64) {
        self.bounds.push((row, rhs));
    }
    /// Rows return slack coefficients directly, ordered as (t,u,v,...)
    /// with t >= norm([u,v,...]). Clarabel consumes s=b-Ax.
    pub fn cone(&mut self, rows: Vec<Vec<f64>>) {
        self.cones.push(rows);
    }
    pub fn solve(self, tuning: &Tuning, demand: Wrench) -> Result<(Vec<f64>, Diagnostics), String> {
        let n = self.variables.len();
        if n == 0 {
            return Ok((
                vec![],
                Diagnostics {
                    status: "NoAuthority".into(),
                    ..Default::default()
                },
            ));
        }
        let output = self
            .variables
            .iter()
            .map(|x| x.output.weighted(tuning))
            .collect::<Vec<_>>();
        let target = demand.weighted(tuning);
        if target.amax() > 1e6
            || output
                .iter()
                .any(|v| v.amax() > 1e6 || !v.norm().is_finite())
        {
            return Err("poorly scaled wrench, adjust force and torque scales".into());
        }
        let mut p = vec![self.row(); n];
        let mut q = self.row();
        for (i, x) in self.variables.iter().enumerate() {
            for j in i..n {
                p[i][j] = output[i].dot(&output[j]);
            }
            // A small positive regularizer selects among redundant outlets.
            p[i][i] += x.quadratic + 1e-9;
            q[i] = x.linear - output[i].dot(&target);
        }
        let mut a = Vec::new();
        let mut b = Vec::new();
        let mut cones = vec![];
        if !self.bounds.is_empty() {
            for (row, rhs) in &self.bounds {
                a.push(row.clone());
                b.push(*rhs);
            }
            cones.push(NonnegativeConeT(a.len()));
        }
        for c in &self.cones {
            for row in c {
                a.push(row.iter().map(|x| -*x).collect());
                b.push(0.);
            }
            cones.push(SecondOrderConeT(c.len()));
        }
        if a.is_empty()
            || a.iter()
                .chain(&p)
                .any(|r| r.len() != n || !r.iter().all(|x| x.is_finite()))
            || !q.iter().chain(&b).all(|x| x.is_finite())
        {
            return Err("nonfinite or malformed actuator constraints".into());
        }
        let p = CscMatrix::from(&p);
        let a = CscMatrix::from(&a);
        let settings = DefaultSettings::<f64> {
            verbose: false,
            max_iter: 80,
            max_threads: 1,
            tol_gap_abs: 1e-10,
            tol_gap_rel: 1e-10,
            tol_feas: 1e-10,
            reduced_tol_gap_abs: 1e-7,
            reduced_tol_gap_rel: 1e-7,
            reduced_tol_feas: 1e-8,
            ..Default::default()
        };
        let mut solver =
            DefaultSolver::new(&p, &q, &a, &b, &cones, settings).map_err(|e| e.to_string())?;
        solver.solve();
        let answer = solver.solution;
        let x = answer.x;
        let gap = (answer.obj_val - answer.obj_val_dual).abs();
        if !matches!(
            answer.status,
            SolverStatus::Solved | SolverStatus::AlmostSolved
        ) || !(0.0..=2e-8).contains(&answer.r_prim)
            || !(0.0..=2e-8).contains(&answer.r_dual)
            || !(0.0..=2e-7 * (1. + answer.obj_val.abs())).contains(&gap)
            || x.len() != n
            || !x.iter().all(|v| v.is_finite())
        {
            return Err(format!(
                "allocation {:?}, residuals {:e} {:e} gap {:e}",
                answer.status, answer.r_prim, answer.r_dual, gap
            ));
        }
        let dot = |a: &Vec<f64>| a.iter().zip(&x).map(|(v, w)| v * w).sum::<f64>();
        let mut violation = 0_f64;
        for (row, b) in self.bounds {
            violation = violation.max(dot(&row) - b);
        }
        for cone in self.cones {
            let norm = cone[1..].iter().map(|r| dot(r).powi(2)).sum::<f64>().sqrt();
            violation = violation.max(norm - dot(&cone[0]));
        }
        if violation > 2e-7 {
            return Err(format!("allocation constraint violated by {violation:e}"));
        }
        Ok((
            x,
            Diagnostics {
                status: format!("{:?}", answer.status),
                iterations: answer.iterations,
                primal_residual: answer.r_prim,
                dual_residual: answer.r_dual,
                gap,
                max_violation: violation,
            },
        ))
    }
}
