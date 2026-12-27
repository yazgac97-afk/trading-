import sys,sqlite3,shutil,glob,hashlib;sys.path.insert(0,'tests');from el import *
t=T();shutil.rmtree('/tmp/sm',ignore_errors=True);shutil.copytree('/tmp/sr','/tmp/sm',ignore=shutil.ignore_patterns('Singleton*','DevTools*'))
f='/tmp/sm/library/shredder.db';c=sqlite3.connect(f);c.execute('pragma wal_checkpoint(truncate)')
for tb,cl in(('requests','batch'),('questions','sec'),('results','trashed')): 
    for (n,) in c.execute("select name from sqlite_master where type='index' and tbl_name=? and sql like ?",(tb,f'%{cl}%')).fetchall(): c.execute(f'drop index {n}')
    c.execute(f'alter table {tb} drop column {cl}')
c.execute('drop table presets');c.execute('pragma user_version=1');c.commit()
def snap(c): 
    o={}
    for (n,) in c.execute("select name from sqlite_master where type='table' and name not like 'fts%' and name not like 'sqlite%'").fetchall():
        cols=[r[1] for r in c.execute(f'pragma table_info({n})') if (n,r[1]) not in(('requests','batch'),('questions','sec'),('results','trashed'))]
        if n in('settings','docs','presets','tests'): o[n]=c.execute(f'select count(*) from {n}').fetchone()[0]; continue
        o[n]=(c.execute(f'select count(*) from {n}').fetchone()[0],hashlib.sha1(repr(sorted(map(repr,c.execute(f"select {','.join(cols)} from {n}")))).encode()).hexdigest())
    return o
b=snap(c);c.close();a=App('/tmp/sm',port=9344,keep=True);d=a.db('list','docs',{});a.nav('#/notes?all=1',500);t(len(a.pg.query_selector_all('.tl'))>=1,'notes visible');a.nav('#/library',500);t(len(a.pg.query_selector_all('[data-doc]'))==len(d),'library visible');t(not a.errs,str(a.errs[:2]));a.close()
c=sqlite3.connect(f);x=snap(c);t(c.execute('pragma user_version').fetchone()[0]==2,'version');[t(b[k]==x.get(k),'table '+k) for k in b if k!='settings'];t(len(glob.glob('/tmp/sm/library/backups/before-v2-*.db'))==1,'copy made before the change');c.close();print(len(b),'tables compared');t.end('migrate')
